import api from './api';

export const projectService = {
  getByWorkspace: async (workspaceId) => {
    const res = await api.get(`/workspaces/${workspaceId}/projects`);
    return res.data;
  },
  create: async (workspaceId, data) => {
    const res = await api.post(`/workspaces/${workspaceId}/projects`, data);
    return res.data;
  },
  getById: async (projectId) => {
    const res = await api.get(`/projects/${projectId}`);
    return res.data;
  },
  delete: async (projectId) => {
    const res = await api.delete(`/projects/${projectId}`);
    return res.data;
  },
  getActivities: async (projectId) => {
    const res = await api.get(`/projects/${projectId}/activities`);
    return res.data;
  },
};
