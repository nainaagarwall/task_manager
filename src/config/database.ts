import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

// Eager connect on import - warms connection pool
prisma.$connect().then(() => {
  console.log('Database connected');
}).catch((err) => {
  console.error('Database connection failed:', err);
  process.exit(1);
});

export default prisma;
