import { Router, Request, Response } from 'express';
import { ProjectRole, TaskStatus, TaskPriority } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import * as projectService from '../services/project.service';
import * as taskService from '../services/task.service';
import * as dashboardService from '../services/dashboard.service';

const router = Router();

router.get('/', (req, res) => {
  if (req.user) {
    return res.redirect('/dashboard');
  }
  res.render('index');
});

router.get('/dashboard', requireAuth, async (req: Request, res: Response) => {
  const statusFilter = req.query.status as string | undefined;
  const priorityFilter = req.query.priority as string | undefined;

  const filters: { status?: TaskStatus; priority?: TaskPriority } = {};
  if (statusFilter && Object.values(TaskStatus).includes(statusFilter as TaskStatus)) {
    filters.status = statusFilter as TaskStatus;
  }
  if (priorityFilter && Object.values(TaskPriority).includes(priorityFilter as TaskPriority)) {
    filters.priority = priorityFilter as TaskPriority;
  }

  const dashboard = await dashboardService.getUserDashboard(req.user!.id, filters);
  res.render('dashboard/index', {
    title: 'Dashboard',
    dashboard,
    filters: { status: statusFilter || '', priority: priorityFilter || '' },
  });
});

router.get('/login', (req, res) => {
  if (req.user) {
    return res.redirect('/dashboard');
  }
  res.render('auth/login', { errors: undefined, values: undefined });
});

router.get('/signup', (req, res) => {
  if (req.user) {
    return res.redirect('/dashboard');
  }
  res.render('auth/signup', { errors: undefined, values: undefined });
});

router.get('/projects', requireAuth, async (req: Request, res: Response) => {
  const projects = await projectService.listUserProjects(req.user!.id);
  res.render('projects/list', { title: 'My Projects', projects });
});

router.get('/projects/new', requireAuth, (req: Request, res: Response) => {
  res.render('projects/new', { title: 'New Project', errors: undefined, values: undefined });
});

router.get('/projects/:slug', requireAuth, async (req: Request, res: Response) => {
  try {
    const project = await projectService.getProjectBySlug(req.params.slug);
    const membership = await projectService.getProjectMembership(project.id, req.user!.id);

    if (!membership) {
      res.status(403).render('projects/list', {
        title: 'My Projects',
        projects: await projectService.listUserProjects(req.user!.id),
      });
      return;
    }

    const isAdmin = membership.role === ProjectRole.ADMIN;
    res.render('projects/detail', { title: project.name, project, isAdmin });
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).render('projects/list', {
        title: 'My Projects',
        projects: await projectService.listUserProjects(req.user!.id),
      });
      return;
    }
    throw err;
  }
});

router.get('/projects/:slug/settings', requireAuth, async (req: Request, res: Response) => {
  try {
    const project = await projectService.getProjectBySlug(req.params.slug);
    const membership = await projectService.getProjectMembership(project.id, req.user!.id);

    if (!membership || membership.role !== ProjectRole.ADMIN) {
      res.redirect(`/projects/${req.params.slug}`);
      return;
    }

    res.render('projects/settings', { title: `${project.name} - Settings`, project });
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).redirect('/projects');
      return;
    }
    throw err;
  }
});

router.get('/projects/:slug/tasks', requireAuth, async (req: Request, res: Response) => {
  try {
    const project = await projectService.getProjectBySlug(req.params.slug);
    const membership = await projectService.getProjectMembership(project.id, req.user!.id);

    if (!membership) {
      res.status(403).redirect('/projects');
      return;
    }

    const statusFilter = req.query.status as string | undefined;
    const assigneeFilter = req.query.assigneeId as string | undefined;
    const priorityFilter = req.query.priority as string | undefined;
    const filters: { status?: 'TODO' | 'IN_PROGRESS' | 'DONE'; assigneeId?: string; priority?: TaskPriority } = {};
    if (statusFilter && ['TODO', 'IN_PROGRESS', 'DONE'].includes(statusFilter)) {
      filters.status = statusFilter as 'TODO' | 'IN_PROGRESS' | 'DONE';
    }
    if (assigneeFilter) {
      filters.assigneeId = assigneeFilter;
    }
    if (priorityFilter && Object.values(TaskPriority).includes(priorityFilter as TaskPriority)) {
      filters.priority = priorityFilter as TaskPriority;
    }

    const tasks = await taskService.listProjectTasks(project.id, filters);
    const isAdmin = membership.role === ProjectRole.ADMIN;

    res.render('tasks/list', {
      title: `${project.name} - Tasks`,
      project,
      tasks,
      isAdmin,
      filters: { status: statusFilter || '', assigneeId: assigneeFilter || '', priority: priorityFilter || '' },
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).redirect('/projects');
      return;
    }
    throw err;
  }
});

router.get('/projects/:slug/tasks/new', requireAuth, async (req: Request, res: Response) => {
  try {
    const project = await projectService.getProjectBySlug(req.params.slug);
    const membership = await projectService.getProjectMembership(project.id, req.user!.id);

    if (!membership) {
      res.status(403).redirect('/projects');
      return;
    }

    res.render('tasks/new', {
      title: 'New Task',
      project,
      members: project.members,
      errors: undefined,
      values: undefined,
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).redirect('/projects');
      return;
    }
    throw err;
  }
});

router.get('/projects/:slug/tasks/:taskId', requireAuth, async (req: Request, res: Response) => {
  try {
    const project = await projectService.getProjectBySlug(req.params.slug);
    const membership = await projectService.getProjectMembership(project.id, req.user!.id);

    if (!membership) {
      res.status(403).redirect('/projects');
      return;
    }

    const task = await taskService.getTaskById(req.params.taskId);

    if (task.projectId !== project.id) {
      res.status(404).redirect(`/projects/${req.params.slug}/tasks`);
      return;
    }

    const isAdmin = membership.role === ProjectRole.ADMIN;
    const isAssignee = task.assigneeId === req.user!.id;

    res.render('tasks/detail', {
      title: task.title,
      project,
      task,
      isAdmin,
      isAssignee,
      members: project.members,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'PROJECT_NOT_FOUND') {
        res.status(404).redirect('/projects');
        return;
      }
      if (err.message === 'TASK_NOT_FOUND') {
        res.status(404).redirect(`/projects/${req.params.slug}/tasks`);
        return;
      }
    }
    throw err;
  }
});

export default router;
