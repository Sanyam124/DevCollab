import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getIO } from '../sockets/socketHandler.js';

const VALID_STATUSES = ['To Do', 'In Progress', 'In Review', 'Done'];

const populateTask = (doc) =>
  doc.populate([
    { path: 'assignedTo', select: 'name email avatar' },
    { path: 'createdBy', select: 'name email' },
  ]);

const emitToProject = (projectId, event, payload) => {
  const io = getIO();
  if (io) {
    io.to(`project:${projectId}`).emit(event, payload);
  }
  
};

const notifyAssignee = async ({ recipientId, sender, task, type, message }) => {
  if (!recipientId || recipientId.toString() === sender._id.toString()) return;

  const notification = await Notification.create({
    recipientId,
    senderId: sender._id,
    type,
    message,
    projectId: task.projectId,
    taskId: task._id,
  });

  await notification.populate('senderId', 'name email');

  const io = getIO();
  if (io) {
    io.to(`user:${recipientId}`).emit('notification:new', { notification });
  }
};

// @desc    Create a new task in a project
// @route   POST /api/projects/:projectId/tasks
// @access  Private (Workspace Member+)
export const createTask = asyncHandler(async (req, res) => {
  const { title, description, status = 'To Do', priority = 'Medium', assignedTo, dueDate } =
    req.body;

  if (!title || !title.trim()) {
    throw new ApiError(400, 'Task title is required');
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new ApiError(400, `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  if (assignedTo) {
    const isMember = req.workspace.members.some(
      (m) => m.user.toString() === assignedTo.toString()
    );
    if (!isMember) {
      throw new ApiError(400, 'Assigned user must be a member of this workspace');
    }
  }

  const columnCount = await Task.countDocuments({
    projectId: req.project._id,
    status,
  });

  const task = await Task.create({
    projectId: req.project._id,
    workspaceId: req.workspace._id,
    title: title.trim(),
    description: description?.trim() || '',
    status,
    priority,
    assignedTo: assignedTo || null,
    createdBy: req.user._id,
    dueDate: dueDate || null,
    order: columnCount,
  });

  await populateTask(task);

  await ActivityLog.create({
    projectId: task.projectId,
    taskId: task._id,
    userId: req.user._id,
    action: 'TASK_CREATED',
    description: `${req.user.name} created "${task.title}" in ${task.status}`,
  });

  emitToProject(task.projectId, 'task:created', { task });

  if (assignedTo) {
    await notifyAssignee({
      recipientId: assignedTo,
      sender: req.user,
      task,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you "${task.title}"`,
    });
  }

  res.status(201).json({
    success: true,
    task,
  });
});

// @desc    Get all tasks for a project (Kanban board)
// @route   GET /api/projects/:projectId/tasks
// @access  Private (Workspace Member+)
export const getProjectTasks = asyncHandler(async (req, res) => {
  const tasks = await Task.find({ projectId: req.project._id })
    .populate('assignedTo', 'name email avatar')
    .populate('createdBy', 'name email')
    .sort({ order: 1, createdAt: 1 });

  res.status(200).json({
    success: true,
    count: tasks.length,
    tasks,
  });
});

// @desc    Update task details
// @route   PATCH /api/tasks/:taskId
// @access  Private (Workspace Member+)
export const updateTask = asyncHandler(async (req, res) => {
  const allowedFields = [
    'title',
    'description',
    'status',
    'priority',
    'assignedTo',
    'dueDate',
    'order',
    'subtasks',
  ];

  const previousAssignee = req.task.assignedTo?.toString() || null;

  if (req.body.assignedTo) {
    const isMember = req.workspace.members.some(
      (m) => m.user.toString() === req.body.assignedTo.toString()
    );
    if (!isMember) {
      throw new ApiError(400, 'Assigned user must be a member of this workspace');
    }
  }

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      req.task[field] =
        typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
    }
  }

  await req.task.save();
  await populateTask(req.task);

  await ActivityLog.create({
    projectId: req.task.projectId,
    taskId: req.task._id,
    userId: req.user._id,
    action: 'TASK_UPDATED',
    description: `${req.user.name} updated "${req.task.title}"`,
  });

  emitToProject(req.task.projectId, 'task:updated', { task: req.task });

  const newAssignee = req.task.assignedTo?._id?.toString() || null;
  if (newAssignee && newAssignee !== previousAssignee) {
    await notifyAssignee({
      recipientId: newAssignee,
      sender: req.user,
      task: req.task,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you "${req.task.title}"`,
    });
  }

  res.status(200).json({
    success: true,
    task: req.task,
  });
});

// @desc    Move task to a different Kanban column / order
// @route   PATCH /api/tasks/:taskId/move
// @access  Private (Workspace Member+)
export const moveTask = asyncHandler(async (req, res) => {
  const { status, order } = req.body;

  if (!status || !VALID_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  const previousStatus = req.task.status;
  req.task.status = status;
  if (typeof order === 'number') {
    req.task.order = order;
  }

  await req.task.save();
  await populateTask(req.task);

  if (previousStatus !== status) {
    await ActivityLog.create({
      projectId: req.task.projectId,
      taskId: req.task._id,
      userId: req.user._id,
      action: 'TASK_MOVED',
      description: `${req.user.name} moved "${req.task.title}" from ${previousStatus} to ${status}`,
    });
  }

  emitToProject(req.task.projectId, 'task:moved', { task: req.task });

  if (req.task.assignedTo && previousStatus !== status) {
    await notifyAssignee({
      recipientId: req.task.assignedTo._id,
      sender: req.user,
      task: req.task,
      type: 'TASK_UPDATED',
      message: `${req.user.name} moved "${req.task.title}" to ${status}`,
    });
  }

  res.status(200).json({
    success: true,
    task: req.task,
  });
});

// @desc    Delete a task
// @route   DELETE /api/tasks/:taskId
// @access  Private (Owner, Admin, or Task Creator)
export const deleteTask = asyncHandler(async (req, res) => {
  const isCreator = req.task.createdBy.toString() === req.user._id.toString();
  const isManager = ['Owner', 'Admin'].includes(req.workspaceRole);

  if (!isCreator && !isManager) {
    throw new ApiError(403, 'Only workspace Owner/Admin or the task creator can delete this task');
  }

  const projectId = req.task.projectId;
  const taskId = req.task._id;
  const taskTitle = req.task.title;

  await req.task.deleteOne();

  await ActivityLog.create({
    projectId,
    taskId,
    userId: req.user._id,
    action: 'TASK_DELETED',
    description: `${req.user.name} deleted "${taskTitle}"`,
  });

  emitToProject(projectId, 'task:deleted', { taskId });

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
  });
});
