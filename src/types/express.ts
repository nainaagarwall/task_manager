import { User, ProjectRole } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: Omit<User, 'password'>;
      projectMember?: { userId: string; projectId: string; role: ProjectRole };
    }
  }
}

export {};
