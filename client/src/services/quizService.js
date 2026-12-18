import api from './api';

export const quizService = {
  getQuizzes: (params) => api.get('/quizzes', { params }),
  getQuizById: (id, params) => api.get(`/quizzes/${id}`, { params }),
  createQuiz: (data) => api.post('/quizzes', data),
  updateQuiz: (id, data) => api.put(`/quizzes/${id}`, data),
  deleteQuiz: (id) => api.delete(`/quizzes/${id}`),
  getHostAnalytics: () => api.get('/quizzes/analytics'),
  getQuizAttempts: (id) => api.get(`/quizzes/${id}/attempts`),
  submitAttempt: (id, answers) => api.post(`/quizzes/${id}/attempt`, { answers }),
};

export const attemptService = {
  getMyAttempts: () => api.get('/attempts/my'),
  getAttemptById: (id) => api.get(`/attempts/${id}`),
};

export const adminService = {
  getStats: () => api.get('/admin/stats'),
  getHosts: (params) => api.get('/admin/hosts', { params }),
  createHost: (data) => api.post('/admin/hosts', data),
  toggleHostStatus: (id) => api.patch(`/admin/hosts/${id}/toggle`),
  deleteHost: (id) => api.delete(`/admin/hosts/${id}`),
  getGlobalAttempts: (params) => api.get('/admin/attempts', { params }),
};

export const liveService = {
  createSession: (data) => api.post('/live', data),
  getHostSessions: () => api.get('/live/host'),
  getSessionByPin: (pin) => api.get(`/live/${pin}`),
  getSessionResults: (pin) => api.get(`/live/${pin}/results`),
};
