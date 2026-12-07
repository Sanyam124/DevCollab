import express from 'express';
import { updateTask, moveTask, deleteTask } from '../controllers/taskController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireTaskAccess } from '../middleware/rbacMiddleware.js';

const router = express.Router();

router.use(protect);

router
  .route('/:taskId')
  .patch(requireTaskAccess(), updateTask)
  .delete(requireTaskAccess(), deleteTask);

router.patch('/:taskId/move', requireTaskAccess(), moveTask);

export default router;
