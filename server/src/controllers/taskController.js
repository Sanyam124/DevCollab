import Task from '../models/Task.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const VALID_STATUSES = ['To Do', 'In Progress', 'In Review', 'Done'];

const populateTask = (doc) =>
  doc.populate([
    { path: 'assignedTo', select: 'name email avatar' },
    { path: 'createdBy', select: 'name email' },
  ]);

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

  // Verify assignee belongs to this workspace (if provided)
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

  req.task.status = status;
  if (typeof order === 'number') {
    req.task.order = order;
  }

  await req.task.save();
  await populateTask(req.task);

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

  await req.task.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
  });
});
