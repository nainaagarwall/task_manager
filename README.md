# Task Manager App

A full-stack task and project management web application with role-based access control, team collaboration, and real-time task tracking.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Railway-blueviolet?style=for-the-badge)](https://task-manager-app-production-1775.up.railway.app)

**[View Live App →](https://task-manager-app-production-1775.up.railway.app)**

---

## Features

**Authentication & Security**
- Signup, login, and logout with JWT stored in httpOnly cookies
- Refresh token rotation for persistent sessions
- Password hashing with bcrypt

**Project Management**
- Create, read, update, and delete projects
- Slug-based URLs for clean navigation
- Delete protection (projects with active tasks can't be removed)

**Team Collaboration**
- Add and remove team members per project
- Role-based access: Admin and Member roles
- Member delete protection (can't remove members with assigned tasks)

**Task Tracking**
- Create tasks with title, description, priority, and due dates
- Assign tasks to project members
- Status workflow: TODO → IN_PROGRESS → DONE
- Priority levels: LOW, MEDIUM, HIGH
- Auto-timestamps (startedAt on progress, completedAt on done)
- Overdue task detection

**Dashboard**
- Aggregated task stats by status
- Overdue task alerts
- Recent activity feed

**Access Control**
- **Admin**: Full CRUD on projects, tasks, and members
- **Member**: View project, create tasks, update status on their own assigned tasks

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express.js |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | JWT (httpOnly cookies) + Refresh Tokens |
| Validation | Zod |
| Templating | EJS |
| Styling | Tailwind CSS (CDN) |
| Deployment | Railway (Railpack) |

---

## Project Structure

```
├── prisma/schema.prisma          # Database schema & migrations
├── src/
│   ├── app.ts                    # Express app setup
│   ├── server.ts                 # Server entry point
│   ├── config/                   # App & database configuration
│   ├── middleware/               # Auth & RBAC middleware
│   ├── routes/                   # Route definitions
│   ├── controllers/              # Request handlers
│   ├── services/                 # Business logic
│   ├── utils/                    # JWT, password helpers
│   └── types/                    # TypeScript type definitions
├── views/                        # EJS templates
│   ├── partials/                 # Header, footer, navbar
│   ├── auth/                     # Login, signup pages
│   ├── projects/                 # Project CRUD pages
│   ├── tasks/                    # Task CRUD pages
│   └── dashboard/                # Dashboard view
├── public/                       # Static assets
├── railway.toml                  # Railway deployment config
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

```bash
git clone <your-repo-url>
cd task-manager-app
npm install
```

### Environment Setup

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/taskmanager"
JWT_SECRET="your-jwt-secret"
REFRESH_TOKEN_SECRET="your-refresh-token-secret"
SESSION_SECRET="your-session-secret"
NODE_ENV="development"
PORT=3000
```

### Database Setup

```bash
npx prisma migrate dev
npx prisma generate
```

### Running Locally

```bash
# Development (hot reload)
npm run dev

# Production build
npm run build
npm start
```

The app will be available at `http://localhost:3000`.

---

## API Documentation

All endpoints (except auth) require a valid JWT cookie.

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/signup` | No | Create a new account |
| POST | `/api/auth/login` | No | Login and receive JWT cookie |
| POST | `/api/auth/logout` | Yes | Clear session and revoke tokens |

### Projects

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/projects` | Yes | List all projects for current user |
| POST | `/api/projects` | Yes | Create a new project |
| GET | `/api/projects/:id` | Yes | Get project details |
| PUT | `/api/projects/:id` | Yes | Update project (Admin only) |
| DELETE | `/api/projects/:id` | Yes | Delete project (Admin only, no active tasks) |

### Members

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/projects/:id/members` | Yes | Add member to project (Admin only) |

### Tasks

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/projects/:id/tasks` | Yes | List all tasks in a project |
| POST | `/api/projects/:id/tasks` | Yes | Create a new task |
| GET | `/api/projects/:id/tasks/:taskId` | Yes | Get task details |
| PUT | `/api/projects/:id/tasks/:taskId` | Yes | Update task |
| DELETE | `/api/projects/:id/tasks/:taskId` | Yes | Delete task (Admin only) |

### Dashboard & Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/dashboard` | Yes | Aggregated stats and activity |
| GET | `/health` | No | Health check endpoint |

---

## Database Schema

```
User ──────────── RefreshToken (1:many)
  │
  └── ProjectMember (composite key: userId + projectId)
        │
        ├── Project (many:1)
        └── Task (assigned tasks)

Project ────────── Task (1:many)
```

**Models:**
- **User** ... email, name, hashed password
- **RefreshToken** ... token string, expiry, linked to user
- **Project** ... name, slug, description, timestamps
- **ProjectMember** ... userId, projectId, role (ADMIN/MEMBER)
- **Task** ... title, description, status, priority, dueDate, assigneeId, startedAt, completedAt

**Enums:**
- `ProjectRole`: ADMIN, MEMBER
- `TaskStatus`: TODO, IN_PROGRESS, DONE
- `TaskPriority`: LOW, MEDIUM, HIGH

---

## Role-Based Access Control

Access is scoped per project through the `ProjectMember` join table.

| Action | Admin | Member |
|--------|-------|--------|
| View project & tasks | ✅ | ✅ |
| Create tasks | ✅ | ✅ |
| Update any task | ✅ | ❌ |
| Update own assigned task status | ✅ | ✅ |
| Delete tasks | ✅ | ❌ |
| Manage members | ✅ | ❌ |
| Edit/delete project | ✅ | ❌ |

The user who creates a project is automatically assigned the ADMIN role.

---

## Deployment

This app is deployed on [Railway](https://railway.app) using the Railpack builder.

### Railway Configuration

The `railway.toml` handles build and deploy settings:

```toml
[deploy]
startCommand = "npx prisma migrate deploy && node dist/server.js"
healthcheckPath = "/health"
```

### Deploy Steps

1. Push your repo to GitHub
2. Connect the repo to a new Railway project
3. Add a PostgreSQL plugin (Railway provisions it automatically)
4. Set environment variables in the Railway dashboard
5. Deploy. Railway runs migrations on startup via the start command.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret for signing access tokens |
| `REFRESH_TOKEN_SECRET` | Yes | Secret for signing refresh tokens |
| `SESSION_SECRET` | Yes | Secret for session management |
| `NODE_ENV` | No | `production` or `development` (default: development) |
| `PORT` | No | Server port (default: 3000) |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

---

## License

This project is licensed under the MIT License.
