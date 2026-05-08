import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'fallback-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret',
  sessionSecret: process.env.SESSION_SECRET || 'fallback-session-secret',
  jwtExpiresIn: '15m',
  refreshExpiresIn: '7d',
  refreshExpiresMs: 7 * 24 * 60 * 60 * 1000,
  cookieSecure: process.env.NODE_ENV === 'production',
};
