import express from 'express';
import path from 'path';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import { config } from './config';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import taskRoutes from './routes/tasks';
import dashboardRoutes from './routes/dashboard';
import pageRoutes from './routes/pages';
import { optionalAuth } from './middleware/auth';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use((req, _res, next) => {
  if (req.method === 'POST' && req.body && req.body._method) {
    req.method = req.body._method.toUpperCase();
    delete req.body._method;
  }
  next();
});

app.use(session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: config.cookieSecure },
}));

app.use(express.static(path.join(__dirname, '../public')));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

app.use((req, res, next) => {
  res.locals.flash = {
    success: req.session?.flash?.success || null,
    error: req.session?.flash?.error || null,
  };
  if (req.session?.flash) {
    delete req.session.flash;
  }
  res.locals.user = null;
  res.locals.currentPath = req.path;
  next();
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects/:id/tasks', taskRoutes);
app.use('/api', dashboardRoutes);

app.use(optionalAuth);

app.use(pageRoutes);

app.use((_req, res) => {
  res.status(404).render('404', { title: 'Page Not Found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).render('error', { title: 'Error', error: config.nodeEnv === 'development' ? err.message : 'Something went wrong' });
});

export default app;
