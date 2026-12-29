import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

// Attach JWT from localStorage to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('mindmap_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getErrorMessage = (err) => {
  const data = err?.response?.data;
  if (data && typeof data === 'object') {
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const details = data.errors.map((e) => e.message).filter(Boolean).join('; ');
      return details ? `${data.message || 'Validation failed'}: ${details}` : data.message;
    }
    if (data.message) return data.message;
  }
  if (err?.response?.status === 500 && typeof data === 'string') {
    return 'Backend API server is unreachable on port 5000. Ensure the backend is running.';
  }
  return err?.message || 'An unexpected error occurred';
};

export default api;
