import express from 'express';
import {
  getProjectById,
  updateProject,
  deleteProject,
  getProjectActivities,
} from '../controllers/projectController.js';
import { createTask, getProjectTasks } from '../controllers/taskController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireProjectAccess } from '../middleware/rbacMiddleware.js';

const router = express.Router();

router.use(protect);

router
  .route('/:projectId')
  .get(requireProjectAccess(), getProjectById)
  .patch(requireProjectAccess('Owner', 'Admin'), updateProject)
  .delete(requireProjectAccess('Owner', 'Admin'), deleteProject);

router
  .route('/:projectId/tasks')
  .post(requireProjectAccess(), createTask)
  .get(requireProjectAccess(), getProjectTasks);

router.get('/:projectId/activities', requireProjectAccess(), getProjectActivities);

export default router;
