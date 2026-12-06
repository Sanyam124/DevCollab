import Workspace from '../models/Workspace.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Role-Based Access Control (RBAC) middleware for workspace routes.
 * Verifies the user is a member of the workspace and holds one of `allowedRoles`.
 * If `allowedRoles` is empty, any workspace member (Owner, Admin, Member) is allowed.
 */
export const requireWorkspaceRole = (...allowedRoles) =>
  asyncHandler(async (req, res, next) => {
    const workspaceId = req.params.workspaceId || req.body.workspaceId;

    if (!workspaceId) {
      throw new ApiError(400, 'Workspace ID is required');
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      throw new ApiError(404, 'Workspace not found');
    }

    const member = workspace.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member) {
      throw new ApiError(403, 'Access denied: you are not a member of this workspace');
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(member.role)) {
      throw new ApiError(
        403,
        `Access denied: requires ${allowedRoles.join(' or ')} role`
      );
    }

    req.workspace = workspace;
    req.workspaceRole = member.role;
    next();
  });
