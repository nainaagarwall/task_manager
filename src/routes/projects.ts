import { Router } from 'express';
import { ProjectRole } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { requireProjectMember, requireProjectRole } from '../middleware/rbac';
import {
  handleCreateProject,
  handleListProjects,
  handleGetProject,
  handleUpdateProject,
  handleDeleteProject,
  handleAddMember,
  handleRemoveMember,
} from '../controllers/project.controller';

const router = Router();

router.post('/', requireAuth, handleCreateProject);
router.get('/', requireAuth, handleListProjects);
router.get('/:id', requireAuth, requireProjectMember, handleGetProject);
router.put('/:id', requireAuth, requireProjectRole(ProjectRole.ADMIN), handleUpdateProject);
router.delete('/:id', requireAuth, requireProjectRole(ProjectRole.ADMIN), handleDeleteProject);
router.post('/:id/members', requireAuth, requireProjectRole(ProjectRole.ADMIN), handleAddMember);
router.delete('/:id/members/:userId', requireAuth, requireProjectRole(ProjectRole.ADMIN), handleRemoveMember);

export default router;
