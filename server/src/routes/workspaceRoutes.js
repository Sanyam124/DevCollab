import express from 'express';
import {
  createWorkspace,
  getMyWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  deleteWorkspace,
  addMember,
  updateMemberRole,
  removeMember,
} from '../controllers/workspaceController.js';
import {
  createProject,
  getWorkspaceProjects,
} from '../controllers/projectController.js';
import { getWorkspaceAnalytics } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireWorkspaceRole } from '../middleware/rbacMiddleware.js';

const router = express.Router();

// Every workspace route requires authentication
router.use(protect);

router.route('/').post(createWorkspace).get(getMyWorkspaces);

router
  .route('/:workspaceId')
  .get(requireWorkspaceRole(), getWorkspaceById)
  .patch(requireWorkspaceRole('Owner', 'Admin'), updateWorkspace)
  .delete(requireWorkspaceRole('Owner'), deleteWorkspace);

router.post(
  '/:workspaceId/members',
  requireWorkspaceRole('Owner', 'Admin'),
  addMember
);

router
  .route('/:workspaceId/members/:userId')
  .patch(requireWorkspaceRole('Owner'), updateMemberRole)
  .delete(requireWorkspaceRole(), removeMember);

router
  .route('/:workspaceId/projects')
  .post(requireWorkspaceRole('Owner', 'Admin'), createProject)
  .get(requireWorkspaceRole(), getWorkspaceProjects);

router.get('/:workspaceId/analytics', requireWorkspaceRole(), getWorkspaceAnalytics);

export default router;
