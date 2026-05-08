import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';

interface TokenPayload {
  userId: string;
  jti?: string;
}

const ACCESS_TOKEN_EXPIRY = 15 * 60;
const REFRESH_TOKEN_EXPIRY = 7 * 24 * 60 * 60;

export function signAccessToken(userId: string): string {
  return jwt.sign({ userId, jti: crypto.randomUUID() }, config.jwtSecret, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function signRefreshToken(userId: string): string {
  return jwt.sign({ userId, jti: crypto.randomUUID() }, config.jwtRefreshSecret, { expiresIn: REFRESH_TOKEN_EXPIRY });
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtRefreshSecret) as TokenPayload;
}
