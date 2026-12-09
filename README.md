# DevCollab — Real-Time Team Project Management & Collaboration Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel)](https://devcollab-workspace.vercel.app)
![Backend](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)
[![MERN Stack](https://img.shields.io/badge/Stack-MERN%20%2B%20Socket.IO-6366F1?style=for-the-badge)](https://github.com/Sanyam124/DevCollab)

**DevCollab** is a full-stack, multi-tenant project management and team collaboration platform inspired by Trello, Jira, and Slack. Built from scratch with the **MERN stack** and **Socket.IO**, it enables software teams to organize workspaces with role-based permissions, manage projects, collaborate on a real-time drag-and-drop Kanban board, and track team progress through MongoDB aggregation analytics.

> **Live App:** [https://devcollab-workspace.vercel.app](https://devcollab-workspace.vercel.app)

---

## Key Features

- **Secure Dual-Token Authentication**
  - Short-lived JWT **Access Tokens (15m)** + **Refresh Token Rotation (7d)** stored in **HTTP-only `SameSite` cookies** (`bcryptjs` password hashing + SHA-256 refresh token hashes in MongoDB for instant revocation).
  - Concurrency-safe **Axios `401` interceptor** with a shared refresh-promise lock for seamless silent token renewal.
- **Multi-Tenant Workspaces & RBAC**
  - Create workspaces and invite teammates by email with **`Owner`**, **`Admin`**, and **`Member`** roles.
  - Server-side RBAC middleware (`requireWorkspaceRole`, `requireProjectAccess`, `requireTaskAccess`) preventing unauthorized cross-workspace access.
- **Real-Time 4-Column Kanban Board**
  - Drag-and-drop tasks across **To Do**, **In Progress**, **In Review**, and **Done** with **optimistic UI updates** and automatic rollback on failure.
  - Live synchronization across connected teammates via **Socket.IO** (`project:<id>` rooms).
- **Task Collaboration, `@mentions` & Activity Logs**
  - Task detail modal with descriptions, due-date / overdue indicators, subtasks, and real-time comments.
  - `@FirstName` mentions trigger persistent **MongoDB notifications** and instant **Socket.IO** alerts (`user:<id>` rooms).
  - Chronological **Project Activity Log** tracking task creation, column moves, updates, deletions, and comments.
- **Workspace Analytics Dashboard**
  - Powered by **MongoDB Aggregation Pipelines** (`$match`, `$group`, `$cond`, `$lookup`, `$unwind`) to compute project completion %, pending/overdue tasks, and per-member contributions.
- **Mobile-Responsive UI**
  - Built with React 19, Vite, and Tailwind CSS v4 for desktop, tablet, and mobile viewports.

---

## System Architecture

```text
Browser (React 19 + Vite + Tailwind CSS v4 on Vercel)
   │
   ├── HTTP/REST (Axios + withCredentials: true) ──► Express.js (Render)
   │                                                    ├── Middlewares (helmet, cors, cookieParser, protect, rbac)
   │                                                    ├── Controllers & Aggregation Pipelines
   │                                                    └── Mongoose ODM ──► MongoDB Atlas (7 Collections)
   │
   └── WebSocket (Socket.IO Client) ───────────────► Socket.IO Server (attached to httpServer)
                                                        ├── Cookie-authenticated handshake (io.use)
                                                        └── Rooms: user:<id> & project:<id>
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router, Axios |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB Atlas, Mongoose ODM (Aggregation Pipelines & Compound Indexes) |
| **Authentication** | JWT (Access + Refresh Rotation), `bcryptjs`, HTTP-only Cookies |
| **Real-Time** | Socket.IO (WebSockets + Room-based Broadcasting) |
| **Deployment** | Vercel (Frontend SPA) + Render (Backend & WebSockets) |

---

## Database Schema (7 Collections)

- **`users`**: Profile info, `bcryptjs` password hash, SHA-256 `refreshTokenHash`
- **`workspaces`**: Workspace metadata, `ownerId`, embedded `members[{ user, role }]` (indexed on `members.user`)
- **`projects`**: Workspace-scoped projects, priority, status, deadline
- **`tasks`**: Kanban status, priority, `order`, `assignedTo`, `dueDate`, `subtasks[]` (compound index on `{ projectId, status, order }`)
- **`comments`**: Task comments with `mentions[]`
- **`notifications`**: Persistent unread/read notifications for task assignments & `@mentions`
- **`activitylogs`**: Audit trail of project actions

---

## Local Development Setup

### 1. Clone the Repository
```bash
git clone https://github.com/Sanyam124/DevCollab.git
cd DevCollab
```

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
```
Create `server/.env` based on `server/.env.example`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:5173
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```
Start the backend:
```bash
npm run dev
```

### 3. Frontend Setup (`client/`)
```bash
cd ../client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Author

**Sanyam Sharma**  
- GitHub: [@Sanyam124](https://github.com/Sanyam124)
- Live Project: [devcollab-workspace.vercel.app](https://devcollab-workspace.vercel.app)
