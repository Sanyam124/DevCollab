import Comment from '../models/Comment.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getIO } from '../sockets/socketHandler.js';

// @desc    Get all comments for a task
// @route   GET /api/tasks/:taskId/comments
// @access  Private (Workspace Member+)
export const getTaskComments = asyncHandler(async (req, res) => {
  const comments = await Comment.find({ taskId: req.task._id })
    .populate('userId', 'name email avatar')
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    count: comments.length,
    comments,
  });
});

// @desc    Add a comment to a task (supports @username mentions)
// @route   POST /api/tasks/:taskId/comments
// @access  Private (Workspace Member+)
export const addComment = asyncHandler(async (req, res) => {
  const { content } = req.body;

  if (!content || !content.trim()) {
    throw new ApiError(400, 'Comment content is required');
  }

  // Populate workspace members to match @mentions against member names
  await req.workspace.populate('members.user', 'name email');

  const lowerContent = content.toLowerCase();
  const mentionedUsers = req.workspace.members
    .map((m) => m.user)
    .filter((u) => {
      if (!u || u._id.toString() === req.user._id.toString()) return false;
      const firstName = u.name.split(' ')[0].toLowerCase();
      return (
        lowerContent.includes(`@${u.name.toLowerCase()}`) ||
        lowerContent.includes(`@${firstName}`)
      );
    });

  const comment = await Comment.create({
    taskId: req.task._id,
    projectId: req.task.projectId,
    userId: req.user._id,
    content: content.trim(),
    mentions: mentionedUsers.map((u) => u._id),
  });

  await comment.populate('userId', 'name email avatar');

  await ActivityLog.create({
    projectId: req.task.projectId,
    taskId: req.task._id,
    userId: req.user._id,
    action: 'COMMENT_ADDED',
    description: `${req.user.name} commented on "${req.task.title}"`,
  });

  const io = getIO();
  if (io) {
    io.to(`project:${req.task.projectId}`).emit('comment:added', {
      taskId: req.task._id,
      comment,
    });
  }

  // Notify mentioned teammates
  for (const mentioned of mentionedUsers) {
    const notification = await Notification.create({
      recipientId: mentioned._id,
      senderId: req.user._id,
      type: 'COMMENT_MENTION',
      message: `${req.user.name} mentioned you in "${req.task.title}"`,
      projectId: req.task.projectId,
      taskId: req.task._id,
    });
    await notification.populate('senderId', 'name email');

    if (io) {
      io.to(`user:${mentioned._id}`).emit('notification:new', { notification });
    }
  }

  res.status(201).json({
    success: true,
    comment,
  });
});
