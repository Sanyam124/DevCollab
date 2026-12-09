import api from './api';

export const workspaceService = {
  getAll: async () => {
    const res = await api.get('/workspaces');
    return res.data;
  },
  create: async (data) => {
    const res = await api.post('/workspaces', data);
    return res.data;
  },
  delete: async (workspaceId) => {
    const res = await api.delete(`/workspaces/${workspaceId}`);
    return res.data;
  },
  addMember: async (workspaceId, data) => {
    const res = await api.post(`/workspaces/${workspaceId}/members`, data);
    return res.data;
  },
  updateMemberRole: async (workspaceId, userId, role) => {
    const res = await api.patch(`/workspaces/${workspaceId}/members/${userId}`, { role });
    return res.data;
  },
  removeMember: async (workspaceId, userId) => {
    const res = await api.delete(`/workspaces/${workspaceId}/members/${userId}`);
    return res.data;
  },
  getAnalytics: async (workspaceId) => {
    const res = await api.get(`/workspaces/${workspaceId}/analytics`);
    return res.data;
  },
};
