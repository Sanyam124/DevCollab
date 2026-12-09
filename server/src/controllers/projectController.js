import Project from '../models/Project.js';
import Task from '../models/Task.js';
import ActivityLog from '../models/ActivityLog.js';
import Comment from '../models/Comment.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

// @desc    Create a project inside a workspace
// @route   POST /api/workspaces/:workspaceId/projects
// @access  Private (Owner, Admin)
export const createProject = asyncHandler(async (req, res) => {
  const { name, description, priority, status, startDate, deadline } = req.body;

  if (!name || !name.trim()) {
    throw new ApiError(400, 'Project name is required');
  }

  const project = await Project.create({
    workspaceId: req.workspace._id,
    name: name.trim(),
    description: description?.trim() || '',
    priority: priority || 'Medium',
    status: status || 'Active',
    startDate: startDate || Date.now(),
    deadline: deadline || null,
    createdBy: req.user._id,
    members: [req.user._id],
  });

  res.status(201).json({
    success: true,
    project: {
      ...project.toObject(),
      totalTasks: 0,
      completedTasks: 0,
      progress: 0,
    },
  });
});

// @desc    Get all projects in a workspace with task completion stats
// @route   GET /api/workspaces/:workspaceId/projects
// @access  Private (Workspace Member+)
export const getWorkspaceProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ workspaceId: req.workspace._id })
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  // Aggregate task counts per project in a single DB query
  const stats = await Task.aggregate([
    { $match: { workspaceId: req.workspace._id } },
    {
      $group: {
        _id: '$projectId',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [s._id.toString(), s]));

  const enriched = projects.map((p) => {
    const s = statsMap.get(p._id.toString()) || { totalTasks: 0, completedTasks: 0 };
    const progress =
      s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0;
    return {
      ...p,
      totalTasks: s.totalTasks,
      completedTasks: s.completedTasks,
      progress,
    };
  });

  res.status(200).json({
    success: true,
    count: enriched.length,
    projects: enriched,
  });
});

// @desc    Get single project details
// @route   GET /api/projects/:projectId
// @access  Private (Workspace Member+)
export const getProjectById = asyncHandler(async (req, res) => {
  await req.project.populate('createdBy', 'name email');

  res.status(200).json({
    success: true,
    role: req.workspaceRole,
    project: req.project,
  });
});

// @desc    Update a project
// @route   PATCH /api/projects/:projectId
// @access  Private (Owner, Admin)
export const updateProject = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'description', 'status', 'priority', 'startDate', 'deadline'];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      req.project[field] =
        typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
    }
  }

  await req.project.save();

  res.status(200).json({
    success: true,
    project: req.project,
  });
});

// @desc    Delete a project and all its tasks
// @route   DELETE /api/projects/:projectId
// @access  Private (Owner, Admin)
export const deleteProject = asyncHandler(async (req, res) => {
  await Promise.all([
    Task.deleteMany({ projectId: req.project._id }),
    Comment.deleteMany({ projectId: req.project._id }),
    ActivityLog.deleteMany({ projectId: req.project._id }),
  ]);
  await req.project.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Project and its tasks deleted successfully',
  });
});

// @desc    Get recent activity logs for a project
// @route   GET /api/projects/:projectId/activities
// @access  Private (Workspace Member+)
export const getProjectActivities = asyncHandler(async (req, res) => {
  const activities = await ActivityLog.find({ projectId: req.project._id })
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .limit(30);

  res.status(200).json({
    success: true,
    count: activities.length,
    activities,
  });
});
