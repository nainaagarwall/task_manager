import { Router } from 'express';
import { ProjectRole } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { requireProjectMember, requireProjectRole } from '../middleware/rbac';
import {
  handleCreateTask,
  handleListTasks,
  handleGetTask,
  handleUpdateTask,
  handleDeleteTask,
} from '../controllers/task.controller';

const router = Router({ mergeParams: true });

router.post('/', requireAuth, requireProjectMember, handleCreateTask);
router.get('/', requireAuth, requireProjectMember, handleListTasks);
router.get('/:taskId', requireAuth, requireProjectMember, handleGetTask);
router.put('/:taskId', requireAuth, requireProjectMember, handleUpdateTask);
router.delete('/:taskId', requireAuth, requireProjectRole(ProjectRole.ADMIN), handleDeleteTask);

export default router;
