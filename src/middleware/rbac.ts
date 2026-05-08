import { Request, Response, NextFunction } from 'express';
import { ProjectRole } from '@prisma/client';
import * as projectService from '../services/project.service';

export async function requireProjectMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  const projectId = req.params.id || req.params.projectId;

  if (!projectId) {
    res.status(400).json({ error: 'Project ID is required' });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const membership = await projectService.getProjectMembership(projectId, req.user.id);

  if (!membership) {
    res.status(403).json({ error: 'You are not a member of this project' });
    return;
  }

  req.projectMember = {
    userId: membership.userId,
    projectId: membership.projectId,
    role: membership.role,
  };

  next();
}

export function requireProjectRole(role: ProjectRole) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const projectId = req.params.id || req.params.projectId;

    if (!projectId) {
      res.status(400).json({ error: 'Project ID is required' });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const membership = await projectService.getProjectMembership(projectId, req.user.id);

    if (!membership) {
      res.status(403).json({ error: 'You are not a member of this project' });
      return;
    }

    const roleHierarchy: Record<ProjectRole, number> = {
      [ProjectRole.ADMIN]: 2,
      [ProjectRole.MEMBER]: 1,
    };

    if (roleHierarchy[membership.role] < roleHierarchy[role]) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    req.projectMember = {
      userId: membership.userId,
      projectId: membership.projectId,
      role: membership.role,
    };

    next();
  };
}
