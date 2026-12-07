import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';

let ioInstance = null;

/**
 * Parses a specific cookie value from the raw `Cookie` HTTP header.
 */
const parseCookie = (cookieHeader = '', name) => {
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
};

export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Authenticate every WebSocket handshake using the HTTP-only accessToken cookie
  ioInstance.use((socket, next) => {
    const token = parseCookie(socket.handshake.headers.cookie, 'accessToken');
    if (!token) {
      return next(new Error('Unauthorized: missing access token'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Unauthorized: invalid or expired token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    // Join personal room for instant notifications
    socket.join(`user:${socket.userId}`);

    // Join a project Kanban board room (only if user is a workspace member)
    socket.on('join_project', async (projectId) => {
      try {
        const project = await Project.findById(projectId);
        if (!project) return;

        const workspace = await Workspace.findById(project.workspaceId);
        const isMember = workspace?.members.some(
          (m) => m.user.toString() === socket.userId.toString()
        );

        if (isMember) {
          socket.join(`project:${projectId}`);
        }
      } catch {
        // Ignore invalid project IDs
      }
    });

    socket.on('leave_project', (projectId) => {
      socket.leave(`project:${projectId}`);
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;
