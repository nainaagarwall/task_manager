import { ProjectRole, TaskStatus } from '@prisma/client';
import slugify from 'slugify';
import prisma from '../config/database';

interface CreateProjectInput {
  name: string;
  description?: string;
  userId: string;
}

interface UpdateProjectInput {
  name?: string;
  description?: string;
}

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugify(name, { lower: true, strict: true });
  let slug = baseSlug;
  let counter = 1;

  while (await prisma.project.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

export async function createProject(input: CreateProjectInput) {
  const slug = await generateUniqueSlug(input.name);

  const project = await prisma.project.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      members: {
        create: {
          userId: input.userId,
          role: ProjectRole.ADMIN,
        },
      },
    },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  return project;
}

export async function listUserProjects(userId: string) {
  const projects = await prisma.project.findMany({
    where: {
      members: { some: { userId } },
    },
    include: {
      _count: { select: { members: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return projects;
}

export async function getProjectBySlug(slug: string) {
  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      tasks: {
        select: { status: true },
      },
    },
  });

  if (!project) {
    throw new Error('PROJECT_NOT_FOUND');
  }

  const taskCounts = {
    TODO: 0,
    IN_PROGRESS: 0,
    DONE: 0,
  };

  for (const task of project.tasks) {
    taskCounts[task.status]++;
  }

  return {
    ...project,
    taskCounts,
  };
}

export async function getProjectById(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      tasks: {
        select: { status: true },
      },
    },
  });

  if (!project) {
    throw new Error('PROJECT_NOT_FOUND');
  }

  const taskCounts = {
    TODO: 0,
    IN_PROGRESS: 0,
    DONE: 0,
  };

  for (const task of project.tasks) {
    taskCounts[task.status]++;
  }

  return {
    ...project,
    taskCounts,
  };
}

export async function updateProject(projectId: string, input: UpdateProjectInput) {
  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (!existing) {
    throw new Error('PROJECT_NOT_FOUND');
  }

  const data: { name?: string; slug?: string; description?: string } = {};

  if (input.name && input.name !== existing.name) {
    data.name = input.name;
    data.slug = await generateUniqueSlug(input.name);
  }

  if (input.description !== undefined) {
    data.description = input.description;
  }

  const project = await prisma.project.update({
    where: { id: projectId },
    data,
  });

  return project;
}

export async function deleteProject(projectId: string) {
  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (!existing) {
    throw new Error('PROJECT_NOT_FOUND');
  }

  const activeTaskCount = await prisma.task.count({
    where: {
      projectId,
      status: { not: TaskStatus.DONE },
    },
  });

  if (activeTaskCount > 0) {
    throw new Error('PROJECT_HAS_ACTIVE_TASKS');
  }

  await prisma.project.delete({ where: { id: projectId } });
}

export async function addMember(projectId: string, email: string, role?: ProjectRole) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error('USER_NOT_FOUND');
  }

  const existingMember = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: user.id, projectId } },
  });

  if (existingMember) {
    throw new Error('ALREADY_MEMBER');
  }

  const member = await prisma.projectMember.create({
    data: {
      userId: user.id,
      projectId,
      role: role || ProjectRole.MEMBER,
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  return member;
}

export async function removeMember(projectId: string, userId: string) {
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });

  if (!member) {
    throw new Error('NOT_A_MEMBER');
  }

  if (member.role === ProjectRole.ADMIN) {
    const adminCount = await prisma.projectMember.count({
      where: { projectId, role: ProjectRole.ADMIN },
    });

    if (adminCount <= 1) {
      throw new Error('LAST_ADMIN');
    }
  }

  const activeTaskCount = await prisma.task.count({
    where: {
      projectId,
      assigneeId: userId,
      status: { not: TaskStatus.DONE },
    },
  });

  if (activeTaskCount > 0) {
    throw new Error('MEMBER_HAS_ACTIVE_TASKS');
  }

  await prisma.projectMember.delete({
    where: { userId_projectId: { userId, projectId } },
  });
}

export async function getProjectMembership(projectId: string, userId: string) {
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });

  return member;
}
