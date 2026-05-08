import { TaskStatus, TaskPriority } from '@prisma/client';
import prisma from '../config/database';

interface DashboardFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
}

export async function getUserDashboard(userId: string, filters?: DashboardFilters) {
  const baseWhere = { assigneeId: userId };

  const [todoCount, inProgressCount, doneCount] = await Promise.all([
    prisma.task.count({
      where: { assigneeId: userId, status: TaskStatus.TODO },
    }),
    prisma.task.count({
      where: { assigneeId: userId, status: TaskStatus.IN_PROGRESS },
    }),
    prisma.task.count({
      where: { assigneeId: userId, status: TaskStatus.DONE },
    }),
  ]);

  const [lowCount, mediumCount, highCount] = await Promise.all([
    prisma.task.count({
      where: { assigneeId: userId, priority: TaskPriority.LOW },
    }),
    prisma.task.count({
      where: { assigneeId: userId, priority: TaskPriority.MEDIUM },
    }),
    prisma.task.count({
      where: { assigneeId: userId, priority: TaskPriority.HIGH },
    }),
  ]);

  const tasksByStatus = {
    TODO: todoCount,
    IN_PROGRESS: inProgressCount,
    DONE: doneCount,
  };

  const tasksByPriority = {
    LOW: lowCount,
    MEDIUM: mediumCount,
    HIGH: highCount,
  };

  const overdueWhere: { assigneeId: string; status: { not: TaskStatus }; dueDate: { lt: Date }; priority?: TaskPriority } = {
    assigneeId: userId,
    status: { not: TaskStatus.DONE },
    dueDate: { lt: new Date() },
  };

  if (filters?.priority) {
    overdueWhere.priority = filters.priority;
  }

  const overdueTasks = await prisma.task.findMany({
    where: overdueWhere,
    include: {
      project: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { dueDate: 'asc' },
  });

  const recentWhere: { assigneeId: string; status?: TaskStatus; priority?: TaskPriority } = { ...baseWhere };
  if (filters?.status) {
    recentWhere.status = filters.status;
  }
  if (filters?.priority) {
    recentWhere.priority = filters.priority;
  }

  const recentTasks = await prisma.task.findMany({
    where: recentWhere,
    include: {
      project: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });

  const projectCount = await prisma.projectMember.count({
    where: { userId },
  });

  return {
    tasksByStatus,
    tasksByPriority,
    overdueTasks,
    recentTasks,
    projectCount,
  };
}
