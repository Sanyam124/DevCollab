import Workspace from '../models/Workspace.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const populateWorkspace = (query) =>
  query.populate('members.user', 'name email avatar');

// @desc    Create a new workspace (creator becomes Owner)
// @route   POST /api/workspaces
// @access  Private
export const createWorkspace = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  if (!name || !name.trim()) {
    throw new ApiError(400, 'Workspace name is required');
  }

  const workspace = await Workspace.create({
    name: name.trim(),
    description: description?.trim() || '',
    ownerId: req.user._id,
    members: [{ user: req.user._id, role: 'Owner' }],
  });

  await workspace.populate('members.user', 'name email avatar');

  res.status(201).json({
    success: true,
    workspace,
  });
});

// @desc    Get all workspaces where the logged-in user is a member
// @route   GET /api/workspaces
// @access  Private
export const getMyWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await populateWorkspace(
    Workspace.find({ 'members.user': req.user._id }).sort({ updatedAt: -1 })
  );

  res.status(200).json({
    success: true,
    count: workspaces.length,
    workspaces,
  });
});

// @desc    Get a single workspace by ID
// @route   GET /api/workspaces/:workspaceId
// @access  Private (Workspace Member+)
export const getWorkspaceById = asyncHandler(async (req, res) => {
  await req.workspace.populate('members.user', 'name email avatar');

  res.status(200).json({
    success: true,
    role: req.workspaceRole,
    workspace: req.workspace,
  });
});

// @desc    Update workspace name or description
// @route   PATCH /api/workspaces/:workspaceId
// @access  Private (Owner, Admin)
export const updateWorkspace = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  if (name !== undefined) {
    if (!name.trim()) throw new ApiError(400, 'Workspace name cannot be empty');
    req.workspace.name = name.trim();
  }
  if (description !== undefined) {
    req.workspace.description = description.trim();
  }

  await req.workspace.save();
  await req.workspace.populate('members.user', 'name email avatar');

  res.status(200).json({
    success: true,
    workspace: req.workspace,
  });
});

// @desc    Delete workspace
// @route   DELETE /api/workspaces/:workspaceId
// @access  Private (Owner only)
export const deleteWorkspace = asyncHandler(async (req, res) => {
  await req.workspace.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Workspace deleted successfully',
  });
});

// @desc    Add a registered user to workspace by email
// @route   POST /api/workspaces/:workspaceId/members
// @access  Private (Owner, Admin)
export const addMember = asyncHandler(async (req, res) => {
  const { email, role = 'Member' } = req.body;

  if (!email) {
    throw new ApiError(400, 'Member email is required');
  }

  if (!['Admin', 'Member'].includes(role)) {
    throw new ApiError(400, 'Role must be Admin or Member');
  }

  if (role === 'Admin' && req.workspaceRole !== 'Owner') {
    throw new ApiError(403, 'Only the workspace Owner can add Admins');
  }

  const userToAdd = await User.findOne({ email: email.toLowerCase().trim() });
  if (!userToAdd) {
    throw new ApiError(404, 'No registered user found with that email');
  }

  const alreadyMember = req.workspace.members.some(
    (m) => m.user.toString() === userToAdd._id.toString()
  );
  if (alreadyMember) {
    throw new ApiError(409, 'User is already a member of this workspace');
  }

  req.workspace.members.push({ user: userToAdd._id, role });
  await req.workspace.save();
  await req.workspace.populate('members.user', 'name email avatar');

  res.status(201).json({
    success: true,
    message: `${userToAdd.name} added as ${role}`,
    workspace: req.workspace,
  });
});

// @desc    Update a member's role (Admin <-> Member)
// @route   PATCH /api/workspaces/:workspaceId/members/:userId
// @access  Private (Owner only)
export const updateMemberRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { role } = req.body;

  if (!['Admin', 'Member'].includes(role)) {
    throw new ApiError(400, 'Role must be Admin or Member');
  }

  const member = req.workspace.members.find((m) => m.user.toString() === userId);
  if (!member) {
    throw new ApiError(404, 'Member not found in this workspace');
  }

  if (member.role === 'Owner') {
    throw new ApiError(400, 'Cannot change the role of the workspace Owner');
  }

  member.role = role;
  await req.workspace.save();
  await req.workspace.populate('members.user', 'name email avatar');

  res.status(200).json({
    success: true,
    workspace: req.workspace,
  });
});

// @desc    Remove a member from workspace (or leave workspace)
// @route   DELETE /api/workspaces/:workspaceId/members/:userId
// @access  Private (Owner, Admin, or self)
export const removeMember = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const isSelf = req.user._id.toString() === userId;

  const target = req.workspace.members.find((m) => m.user.toString() === userId);
  if (!target) {
    throw new ApiError(404, 'Member not found in this workspace');
  }

  if (target.role === 'Owner') {
    throw new ApiError(400, 'Workspace Owner cannot be removed');
  }

  if (!isSelf && !['Owner', 'Admin'].includes(req.workspaceRole)) {
    throw new ApiError(403, 'Access denied: insufficient permissions');
  }

  if (!isSelf && target.role === 'Admin' && req.workspaceRole !== 'Owner') {
    throw new ApiError(403, 'Only the Owner can remove an Admin');
  }

  req.workspace.members = req.workspace.members.filter(
    (m) => m.user.toString() !== userId
  );
  await req.workspace.save();
  await req.workspace.populate('members.user', 'name email avatar');

  res.status(200).json({
    success: true,
    message: isSelf ? 'Left workspace' : 'Member removed',
    workspace: req.workspace,
  });
});
