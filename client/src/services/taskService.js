import api from './api';

export const taskService = {
  getByProject: async (projectId) => {
    const res = await api.get(`/projects/${projectId}/tasks`);
    return res.data;
  },
  create: async (projectId, data) => {
    const res = await api.post(`/projects/${projectId}/tasks`, data);
    return res.data;
  },
  update: async (taskId, data) => {
    const res = await api.patch(`/tasks/${taskId}`, data);
    return res.data;
  },
  move: async (taskId, status, order = 0) => {
    const res = await api.patch(`/tasks/${taskId}/move`, { status, order });
    return res.data;
  },
  delete: async (taskId) => {
    const res = await api.delete(`/tasks/${taskId}`);
    return res.data;
  },
  getComments: async (taskId) => {
    const res = await api.get(`/tasks/${taskId}/comments`);
    return res.data;
  },
  addComment: async (taskId, content) => {
    const res = await api.post(`/tasks/${taskId}/comments`, { content });
    return res.data;
  },
};
