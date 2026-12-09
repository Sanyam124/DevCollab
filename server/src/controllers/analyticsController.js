import Project from '../models/Project.js';
import Task from '../models/Task.js';
import asyncHandler from '../utils/asyncHandler.js';

// @desc    Get workspace analytics using MongoDB aggregation pipelines
// @route   GET /api/workspaces/:workspaceId/analytics
// @access  Private (Workspace Member+)
export const getWorkspaceAnalytics = asyncHandler(async (req, res) => {
  const workspaceId = req.workspace._id;
  const now = new Date();

  const [totalProjects, summaryAgg, statusAgg, priorityAgg, memberAgg, projectAgg] =
    await Promise.all([
      Project.countDocuments({ workspaceId }),

      // Overall task summary (total, completed, pending, overdue)
      Task.aggregate([
        { $match: { workspaceId } },
        {
          $group: {
            _id: null,
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
            overdueTasks: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', 'Done'] },
                      { $ne: ['$dueDate', null] },
                      { $lt: ['$dueDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),

      // Breakdown by Kanban status
      Task.aggregate([
        { $match: { workspaceId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),

      // Breakdown by priority
      Task.aggregate([
        { $match: { workspaceId } },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),

      // Team member contributions
      Task.aggregate([
        { $match: { workspaceId, assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo',
            assignedTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        {
          $project: {
            _id: 1,
            name: '$user.name',
            email: '$user.email',
            assignedTasks: 1,
            completedTasks: 1,
          },
        },
        { $sort: { completedTasks: -1, assignedTasks: -1 } },
      ]),

      // Per-project completion breakdown
      Task.aggregate([
        { $match: { workspaceId } },
        {
          $group: {
            _id: '$projectId',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
          },
        },
        {
          $lookup: {
            from: 'projects',
            localField: '_id',
            foreignField: '_id',
            as: 'project',
          },
        },
        { $unwind: '$project' },
        {
          $project: {
            _id: 1,
            name: '$project.name',
            totalTasks: 1,
            completedTasks: 1,
            progress: {
              $round: [
                { $multiply: [{ $divide: ['$completedTasks', '$totalTasks'] }, 100] },
                0,
              ],
            },
          },
        },
      ]),
    ]);

  const rawSummary = summaryAgg[0] || {
    totalTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
  };

  const pendingTasks = rawSummary.totalTasks - rawSummary.completedTasks;

  res.status(200).json({
    success: true,
    analytics: {
      totalProjects,
      totalTasks: rawSummary.totalTasks,
      completedTasks: rawSummary.completedTasks,
      pendingTasks,
      overdueTasks: rawSummary.overdueTasks,
      tasksByStatus: statusAgg,
      tasksByPriority: priorityAgg,
      memberContributions: memberAgg,
      projectProgress: projectAgg,
    },
  });
});
