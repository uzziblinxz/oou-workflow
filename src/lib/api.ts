const API_BASE = '/api';

export const api = {
  async request(endpoint: string, options: RequestInit = {}) {
    const token = localStorage.getItem('token');
    const headers = {
      ...options.headers as any,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'An error occurred' }));
      throw new Error(error.error || 'Request failed');
    }
    return response.json();
  },

  auth: {
    login: (credentials: any) => api.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    }),
    register: (data: any) => api.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  },

  documents: {
    upload: (formData: FormData) => api.request('/documents/upload', {
      method: 'POST',
      body: formData,
    }),
    getMy: () => api.request('/documents/my'),
    getPending: () => api.request('/documents/pending'),
    approve: (id: number, data: any) => api.request(`/documents/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  },

  admin: {
    getAuditTrail: () => api.request('/audit-trail'),
  }
};
