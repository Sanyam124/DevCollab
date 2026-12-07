import Workspace from '../models/Workspace.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const verifyWorkspaceMember = async (workspaceId, userId, allowedRoles) => {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new ApiError(404, 'Workspace not found');
  }

  const member = workspace.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  if (!member) {
    throw new ApiError(403, 'Access denied: you are not a member of this workspace');
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(member.role)) {
    throw new ApiError(403, `Access denied: requires ${allowedRoles.join(' or ')} role`);
  }

  return { workspace, role: member.role };
};

/**
 * RBAC middleware for workspace-scoped routes.
 */
export const requireWorkspaceRole = (...allowedRoles) =>
  asyncHandler(async (req, res, next) => {
    const workspaceId = req.params.workspaceId || req.body.workspaceId;
    if (!workspaceId) {
      throw new ApiError(400, 'Workspace ID is required');
    }

    const { workspace, role } = await verifyWorkspaceMember(
      workspaceId,
      req.user._id,
      allowedRoles
    );

    req.workspace = workspace;
    req.workspaceRole = role;
    next();
  });

/**
 * RBAC middleware for project-scoped routes (/api/projects/:projectId).
 * Prevents unauthorized access to another workspace's projects.
 */
export const requireProjectAccess = (...allowedRoles) =>
  asyncHandler(async (req, res, next) => {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      throw new ApiError(404, 'Project not found');
    }

    const { workspace, role } = await verifyWorkspaceMember(
      project.workspaceId,
      req.user._id,
      allowedRoles
    );

    req.project = project;
    req.workspace = workspace;
    req.workspaceRole = role;
    next();
  });

/**
 * RBAC middleware for task-scoped routes (/api/tasks/:taskId).
 * Prevents unauthorized access to another workspace's tasks.
 */
export const requireTaskAccess = (...allowedRoles) =>
  asyncHandler(async (req, res, next) => {
    const { taskId } = req.params;
    const task = await Task.findById(taskId);
    if (!task) {
      throw new ApiError(404, 'Task not found');
    }

    const { workspace, role } = await verifyWorkspaceMember(
      task.workspaceId,
      req.user._id,
      allowedRoles
    );

    req.task = task;
    req.workspace = workspace;
    req.workspaceRole = role;
    next();
  });
