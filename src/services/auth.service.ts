import { User } from '@prisma/client';
import prisma from '../config/database';
import { hashPassword, verifyPassword } from '../utils/password';
import { signAccessToken, signRefreshToken } from '../utils/jwt';
import { config } from '../config';

interface SignupInput {
  email: string;
  name: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function signup(input: SignupInput): Promise<{ user: Omit<User, 'password'>; tokens: AuthTokens }> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new Error('EMAIL_EXISTS');
  }

  const hashed = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      password: hashed,
    },
  });

  const tokens = await generateTokens(user.id);
  const { password: _, ...userWithoutPassword } = user;

  return { user: userWithoutPassword, tokens };
}

export async function login(input: LoginInput): Promise<{ user: Omit<User, 'password'>; tokens: AuthTokens }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(input.password, user.password);
  if (!valid) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const tokens = await generateTokens(user.id);
  const { password: _, ...userWithoutPassword } = user;

  return { user: userWithoutPassword, tokens };
}

export async function logout(refreshToken: string): Promise<void> {
  await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
}

export async function refresh(refreshToken: string): Promise<AuthTokens | null> {
  const stored = await prisma.refreshToken.findUnique({ where: { token: refreshToken } });
  if (!stored || stored.expiresAt < new Date()) {
    if (stored) {
      await prisma.refreshToken.delete({ where: { id: stored.id } });
    }
    return null;
  }

  await prisma.refreshToken.delete({ where: { id: stored.id } });
  return generateTokens(stored.userId);
}

async function generateTokens(userId: string): Promise<AuthTokens> {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId,
      expiresAt: new Date(Date.now() + config.refreshExpiresMs),
    },
  });

  return { accessToken, refreshToken };
}
