import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8000',
  timeout: 30000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (email, password) => {
    try {
      const response = await api.post('/auth/login', { email, password });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Login failed');
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
      return { success: true };
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Logout failed');
    }
  },
};

// Sessions API
export const sessionsAPI = {
  startSession: async (patientName, patientEmail, sessionTitle) => {
    try {
      const response = await api.post('/sessions/start', {
        patient_name: patientName,
        patient_email: patientEmail,
        session_title: sessionTitle,
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to start session');
    }
  },

  uploadAudio: async (sessionId, audioFile, onProgress) => {
    try {
      const formData = new FormData();
      formData.append('audio_file', audioFile);

      const response = await api.post(`/sessions/${sessionId}/upload-audio`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress(progress);
          }
        },
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to upload audio');
    }
  },

  getSession: async (sessionId) => {
    try {
      const response = await api.get(`/sessions/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to get session');
    }
  },

  listSessions: async (page = 1, perPage = 10) => {
    try {
      const response = await api.get('/sessions/', {
        params: { page, per_page: perPage },
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to list sessions');
    }
  },
};

// SOAP Notes API
export const soapAPI = {
  getSOAPNote: async (sessionId) => {
    try {
      const response = await api.get(`/soap/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to get SOAP note');
    }
  },

  updateSOAPNote: async (sessionId, section, content) => {
    try {
      const response = await api.put(`/soap/${sessionId}`, {
        section,
        content,
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to update SOAP note');
    }
  },

  regenerateSOAPNote: async (sessionId, section = null) => {
    try {
      const response = await api.post(`/soap/${sessionId}/regenerate`, {
        section,
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to regenerate SOAP note');
    }
  },
};

// Email API
export const emailAPI = {
  sendEmails: async (sessionId, doctorEmail, patientEmail, sendToPatient = true) => {
    try {
      const response = await api.post('/email/send', {
        session_id: sessionId,
        doctor_email: doctorEmail,
        patient_email: patientEmail,
        send_to_patient: sendToPatient,
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to send emails');
    }
  },

  getEmailLogs: async (sessionId) => {
    try {
      const response = await api.get(`/email/logs/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.detail || 'Failed to get email logs');
    }
  },
};

// Health check API
export const healthAPI = {
  checkHealth: async () => {
    try {
      const response = await api.get('/health');
      return response.data;
    } catch (error) {
      throw new Error('Health check failed');
    }
  },
};

export default api; 