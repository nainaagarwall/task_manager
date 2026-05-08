import app from './app';
import { config } from './config';
import prisma from './config/database';

async function start() {
  await prisma.$queryRaw`SELECT 1`;
  console.log('Database pool warm');

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${config.port} in ${config.nodeEnv} mode`);
  });

  process.on('SIGTERM', () => {
    server.close(() => prisma.$disconnect().then(() => process.exit(0)));
  });

  process.on('SIGINT', () => {
    server.close(() => prisma.$disconnect().then(() => process.exit(0)));
  });
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
