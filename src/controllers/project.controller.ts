import { Request, Response } from 'express';
import { z } from 'zod';
import { ProjectRole } from '@prisma/client';
import * as projectService from '../services/project.service';

const createProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100, 'Project name must be 100 characters or less'),
  description: z.string().max(500, 'Description must be 500 characters or less').optional(),
});

const updateProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100, 'Project name must be 100 characters or less').optional(),
  description: z.string().max(500, 'Description must be 500 characters or less').optional(),
});

const addMemberSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.nativeEnum(ProjectRole).optional(),
});

export async function handleCreateProject(req: Request, res: Response): Promise<void> {
  const result = createProjectSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      res.status(400).render('projects/new', {
        title: 'New Project',
        errors,
        values: { name: req.body.name, description: req.body.description },
      });
      return;
    }
    res.status(400).json({ error: 'Validation failed', details: errors });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const project = await projectService.createProject({
      name: result.data.name,
      description: result.data.description,
      userId: req.user.id,
    });

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Project created successfully!' };
      res.redirect(`/projects/${project.slug}`);
      return;
    }

    res.status(201).json(project);
  } catch (err) {
    throw err;
  }
}

export async function handleListProjects(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const projects = await projectService.listUserProjects(req.user.id);
  res.status(200).json(projects);
}

export async function handleGetProject(req: Request, res: Response): Promise<void> {
  try {
    const project = await projectService.getProjectById(req.params.id);
    res.status(200).json(project);
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    throw err;
  }
}

export async function handleUpdateProject(req: Request, res: Response): Promise<void> {
  const result = updateProjectSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    res.status(400).json({ error: 'Validation failed', details: errors });
    return;
  }

  try {
    const project = await projectService.updateProject(req.params.id, result.data);
    res.status(200).json(project);
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    throw err;
  }
}

export async function handleDeleteProject(req: Request, res: Response): Promise<void> {
  try {
    await projectService.deleteProject(req.params.id);

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Project deleted successfully!' };
      res.redirect('/projects');
      return;
    }

    res.status(204).send();
  } catch (err) {
    if (err instanceof Error) {
      const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
      switch (err.message) {
        case 'PROJECT_NOT_FOUND':
          if (isFormSubmission) {
            req.session.flash = { error: 'Project not found.' };
            res.redirect('/projects');
            return;
          }
          res.status(404).json({ error: 'Project not found' });
          return;
        case 'PROJECT_HAS_ACTIVE_TASKS':
          if (isFormSubmission) {
            req.session.flash = { error: 'Cannot delete project with active tasks. Complete or remove all tasks first.' };
            res.redirect('back');
            return;
          }
          res.status(400).json({ error: 'Cannot delete project with active tasks' });
          return;
      }
    }
    throw err;
  }
}

export async function handleAddMember(req: Request, res: Response): Promise<void> {
  const result = addMemberSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    res.status(400).json({ error: 'Validation failed', details: errors });
    return;
  }

  try {
    const member = await projectService.addMember(req.params.id, result.data.email, result.data.role);
    res.status(201).json(member);
  } catch (err) {
    if (err instanceof Error) {
      switch (err.message) {
        case 'USER_NOT_FOUND':
          res.status(404).json({ error: 'User not found with that email' });
          return;
        case 'ALREADY_MEMBER':
          res.status(409).json({ error: 'User is already a member of this project' });
          return;
      }
    }
    throw err;
  }
}

export async function handleRemoveMember(req: Request, res: Response): Promise<void> {
  try {
    await projectService.removeMember(req.params.id, req.params.userId);

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Member removed successfully!' };
      res.redirect('back');
      return;
    }

    res.status(204).send();
  } catch (err) {
    if (err instanceof Error) {
      const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
      switch (err.message) {
        case 'NOT_A_MEMBER':
          if (isFormSubmission) {
            req.session.flash = { error: 'User is not a member of this project.' };
            res.redirect('back');
            return;
          }
          res.status(404).json({ error: 'User is not a member of this project' });
          return;
        case 'LAST_ADMIN':
          if (isFormSubmission) {
            req.session.flash = { error: 'Cannot remove the last admin from the project.' };
            res.redirect('back');
            return;
          }
          res.status(400).json({ error: 'Cannot remove the last admin from the project' });
          return;
        case 'MEMBER_HAS_ACTIVE_TASKS':
          if (isFormSubmission) {
            req.session.flash = { error: 'Cannot remove member with active tasks. Reassign or complete their tasks first.' };
            res.redirect('back');
            return;
          }
          res.status(400).json({ error: 'Cannot remove member with active tasks' });
          return;
      }
    }
    throw err;
  }
}
