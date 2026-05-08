import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { verifyAccessToken, verifyRefreshToken, signAccessToken } from '../utils/jwt';
import { config } from '../config';

async function resolveUser(req: Request, res: Response): Promise<boolean> {
  const accessToken = req.cookies.access_token;

  if (accessToken) {
    try {
      const payload = verifyAccessToken(accessToken);
      const user = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (user) {
        const { password: _, ...userWithoutPassword } = user;
        req.user = userWithoutPassword;
        res.locals.user = userWithoutPassword;
        return true;
      }
    } catch {
    }
  }

  const refreshToken = req.cookies.refresh_token;
  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const stored = await prisma.refreshToken.findUnique({ where: { token: refreshToken } });
      if (stored && stored.expiresAt > new Date()) {
        const user = await prisma.user.findUnique({ where: { id: payload.userId } });
        if (user) {
          const newAccessToken = signAccessToken(user.id);
          res.cookie('access_token', newAccessToken, {
            httpOnly: true,
            secure: config.cookieSecure,
            sameSite: 'lax',
            maxAge: 15 * 60 * 1000,
          });
          const { password: _, ...userWithoutPassword } = user;
          req.user = userWithoutPassword;
          res.locals.user = userWithoutPassword;
          return true;
        }
      }
    } catch {
    }
  }

  return false;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authenticated = await resolveUser(req, res);
  if (!authenticated) {
    const isApiRequest = req.path.startsWith('/api') || req.headers.accept?.includes('application/json');
    if (isApiRequest) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    res.redirect('/login');
    return;
  }
  next();
}

export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  await resolveUser(req, res);
  next();
}
