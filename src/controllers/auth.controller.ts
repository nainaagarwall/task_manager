import { Request, Response } from 'express';
import { z } from 'zod';
import { config } from '../config';
import * as authService from '../services/auth.service';

const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    maxAge: config.refreshExpiresMs,
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
}

export async function handleSignup(req: Request, res: Response): Promise<void> {
  const result = signupSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    res.status(400).render('auth/signup', {
      errors,
      values: { email: req.body.email, name: req.body.name },
    });
    return;
  }

  try {
    const { user, tokens } = await authService.signup(result.data);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    req.session.flash = { success: 'Account created successfully!' };
    res.redirect('/dashboard');
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      res.status(409).render('auth/signup', {
        errors: { email: ['An account with this email already exists'] },
        values: { email: req.body.email, name: req.body.name },
      });
      return;
    }
    throw err;
  }
}

export async function handleLogin(req: Request, res: Response): Promise<void> {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    res.status(400).render('auth/login', {
      errors,
      values: { email: req.body.email },
    });
    return;
  }

  try {
    const { user, tokens } = await authService.login(result.data);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    req.session.flash = { success: 'Welcome back!' };
    res.redirect('/dashboard');
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_CREDENTIALS') {
      res.status(401).render('auth/login', {
        errors: { email: ['Invalid email or password'] },
        values: { email: req.body.email },
      });
      return;
    }
    throw err;
  }
}

export async function handleLogout(req: Request, res: Response): Promise<void> {
  const refreshToken = req.cookies.refresh_token;
  if (refreshToken) {
    await authService.logout(refreshToken);
  }
  clearAuthCookies(res);
  req.session.flash = { success: 'You have been logged out.' };
  res.redirect('/login');
}

export async function handleRefresh(req: Request, res: Response): Promise<void> {
  const refreshToken = req.cookies.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ error: 'No refresh token' });
    return;
  }

  const tokens = await authService.refresh(refreshToken);
  if (!tokens) {
    clearAuthCookies(res);
    res.status(401).json({ error: 'Invalid refresh token' });
    return;
  }

  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
  res.status(200).json({ message: 'Tokens refreshed' });
}
