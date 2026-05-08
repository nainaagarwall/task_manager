import { TaskStatus, TaskPriority } from '@prisma/client';
import prisma from '../config/database';

interface CreateTaskInput {
  title: string;
  description?: string;
  projectId: string;
  creatorId: string;
  assigneeId?: string;
  dueDate?: Date;
  priority?: TaskPriority;
}

interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  assigneeId?: string | null;
  dueDate?: Date | null;
  priority?: TaskPriority;
}

interface TaskFilters {
  status?: TaskStatus;
  assigneeId?: string;
  priority?: TaskPriority;
}

async function validateAssigneeIsMember(projectId: string, assigneeId: string): Promise<void> {
  const membership = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: assigneeId, projectId } },
  });

  if (!membership) {
    throw new Error('ASSIGNEE_NOT_MEMBER');
  }
}

export async function createTask(input: CreateTaskInput) {
  if (input.assigneeId) {
    await validateAssigneeIsMember(input.projectId, input.assigneeId);
  }

  const task = await prisma.task.create({
    data: {
      title: input.title,
      description: input.description,
      projectId: input.projectId,
      creatorId: input.creatorId,
      assigneeId: input.assigneeId,
      dueDate: input.dueDate,
      priority: input.priority,
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true, slug: true } },
    },
  });

  return task;
}

export async function listProjectTasks(projectId: string, filters?: TaskFilters) {
  const where: { projectId: string; status?: TaskStatus; assigneeId?: string; priority?: TaskPriority } = { projectId };

  if (filters?.status) {
    where.status = filters.status;
  }

  if (filters?.assigneeId) {
    where.assigneeId = filters.assigneeId;
  }

  if (filters?.priority) {
    where.priority = filters.priority;
  }

  const tasks = await prisma.task.findMany({
    where,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return tasks;
}

export async function getTaskById(taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true, slug: true } },
    },
  });

  if (!task) {
    throw new Error('TASK_NOT_FOUND');
  }

  return task;
}

export async function updateTask(taskId: string, input: UpdateTaskInput) {
  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) {
    throw new Error('TASK_NOT_FOUND');
  }

  if (input.assigneeId) {
    await validateAssigneeIsMember(existing.projectId, input.assigneeId);
  }

  const data: {
    title?: string;
    description?: string;
    status?: TaskStatus;
    assigneeId?: string | null;
    dueDate?: Date | null;
    startedAt?: Date | null;
    completedAt?: Date | null;
    priority?: TaskPriority;
  } = {};

  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
  if (input.dueDate !== undefined) data.dueDate = input.dueDate;
  if (input.priority !== undefined) data.priority = input.priority;

  if (input.status !== undefined) {
    data.status = input.status;

    if (input.status === TaskStatus.IN_PROGRESS && existing.status !== TaskStatus.IN_PROGRESS) {
      data.startedAt = new Date();
    }

    if (input.status === TaskStatus.DONE && existing.status !== TaskStatus.DONE) {
      data.completedAt = new Date();
    }

    if (input.status === TaskStatus.TODO) {
      data.startedAt = null;
      data.completedAt = null;
    }
  }

  const task = await prisma.task.update({
    where: { id: taskId },
    data,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true, slug: true } },
    },
  });

  return task;
}

export async function deleteTask(taskId: string) {
  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) {
    throw new Error('TASK_NOT_FOUND');
  }

  await prisma.task.delete({ where: { id: taskId } });
}
