import { Request, Response } from 'express';
import { z } from 'zod';
import { TaskStatus, TaskPriority, ProjectRole } from '@prisma/client';
import * as taskService from '../services/task.service';

const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title must be 200 characters or less'),
  description: z.string().max(2000, 'Description must be 2000 characters or less').optional(),
  assigneeId: z.string().optional(),
  dueDate: z.string().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title must be 200 characters or less').optional(),
  description: z.string().max(2000, 'Description must be 2000 characters or less').optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
});

export async function handleCreateTask(req: Request, res: Response): Promise<void> {
  const result = createTaskSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      res.status(400).render('tasks/new', {
        title: 'New Task',
        errors,
        values: req.body,
        project: { id: req.params.id },
        members: [],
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
    const dueDate = result.data.dueDate ? new Date(result.data.dueDate) : undefined;

    const task = await taskService.createTask({
      title: result.data.title,
      description: result.data.description,
      projectId: req.params.id,
      creatorId: req.user.id,
      assigneeId: result.data.assigneeId || undefined,
      dueDate,
      priority: result.data.priority,
    });

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Task created successfully!' };
      res.redirect(`/projects/${task.project.slug}/tasks`);
      return;
    }

    res.status(201).json(task);
  } catch (err) {
    if (err instanceof Error && err.message === 'ASSIGNEE_NOT_MEMBER') {
      const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
      if (isFormSubmission) {
        res.status(400).render('tasks/new', {
          title: 'New Task',
          errors: { assigneeId: ['Assignee must be a project member'] },
          values: req.body,
          project: { id: req.params.id },
          members: [],
        });
        return;
      }
      res.status(400).json({ error: 'Assignee must be a member of the project' });
      return;
    }
    throw err;
  }
}

export async function handleListTasks(req: Request, res: Response): Promise<void> {
  const status = req.query.status as TaskStatus | undefined;
  const assigneeId = req.query.assigneeId as string | undefined;
  const priority = req.query.priority as TaskPriority | undefined;

  const filters: { status?: TaskStatus; assigneeId?: string; priority?: TaskPriority } = {};
  if (status && Object.values(TaskStatus).includes(status)) {
    filters.status = status;
  }
  if (assigneeId) {
    filters.assigneeId = assigneeId;
  }
  if (priority && Object.values(TaskPriority).includes(priority)) {
    filters.priority = priority;
  }

  const tasks = await taskService.listProjectTasks(req.params.id, filters);
  res.status(200).json(tasks);
}

export async function handleGetTask(req: Request, res: Response): Promise<void> {
  try {
    const task = await taskService.getTaskById(req.params.taskId);

    if (task.projectId !== req.params.id) {
      res.status(404).json({ error: 'Task not found in this project' });
      return;
    }

    res.status(200).json(task);
  } catch (err) {
    if (err instanceof Error && err.message === 'TASK_NOT_FOUND') {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    throw err;
  }
}

export async function handleUpdateTask(req: Request, res: Response): Promise<void> {
  const result = updateTaskSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    res.status(400).json({ error: 'Validation failed', details: errors });
    return;
  }

  if (!req.user || !req.projectMember) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const existingTask = await taskService.getTaskById(req.params.taskId);

    if (existingTask.projectId !== req.params.id) {
      res.status(404).json({ error: 'Task not found in this project' });
      return;
    }

    const isAdmin = req.projectMember.role === ProjectRole.ADMIN;
    const isAssignee = existingTask.assigneeId === req.user.id;

    if (!isAdmin) {
      if (!isAssignee) {
        res.status(403).json({ error: 'You can only update tasks assigned to you' });
        return;
      }

      const allowedFields = ['status'];
      const attemptedFields = Object.keys(result.data).filter(
        (key) => result.data[key as keyof typeof result.data] !== undefined
      );
      const disallowedFields = attemptedFields.filter((f) => !allowedFields.includes(f));

      if (disallowedFields.length > 0) {
        res.status(403).json({ error: 'Members can only update the status of their assigned tasks' });
        return;
      }
    }

    const updateInput: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      assigneeId?: string | null;
      dueDate?: Date | null;
      priority?: TaskPriority;
    } = {};

    if (result.data.title !== undefined) updateInput.title = result.data.title;
    if (result.data.description !== undefined) updateInput.description = result.data.description;
    if (result.data.status !== undefined) updateInput.status = result.data.status;
    if (result.data.assigneeId !== undefined) updateInput.assigneeId = result.data.assigneeId;
    if (result.data.dueDate !== undefined) {
      updateInput.dueDate = result.data.dueDate ? new Date(result.data.dueDate) : null;
    }
    if (result.data.priority !== undefined) updateInput.priority = result.data.priority;

    const task = await taskService.updateTask(req.params.taskId, updateInput);

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Task updated successfully!' };
      res.redirect(`/projects/${task.project.slug}/tasks/${task.id}`);
      return;
    }

    res.status(200).json(task);
  } catch (err) {
    if (err instanceof Error) {
      switch (err.message) {
        case 'TASK_NOT_FOUND':
          res.status(404).json({ error: 'Task not found' });
          return;
        case 'ASSIGNEE_NOT_MEMBER':
          res.status(400).json({ error: 'Assignee must be a member of the project' });
          return;
      }
    }
    throw err;
  }
}

export async function handleDeleteTask(req: Request, res: Response): Promise<void> {
  try {
    const existingTask = await taskService.getTaskById(req.params.taskId);

    if (existingTask.projectId !== req.params.id) {
      res.status(404).json({ error: 'Task not found in this project' });
      return;
    }

    await taskService.deleteTask(req.params.taskId);

    const isFormSubmission = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmission) {
      req.session.flash = { success: 'Task deleted successfully!' };
      res.redirect(`/projects/${existingTask.project.slug}/tasks`);
      return;
    }

    res.status(204).send();
  } catch (err) {
    if (err instanceof Error && err.message === 'TASK_NOT_FOUND') {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    throw err;
  }
}
