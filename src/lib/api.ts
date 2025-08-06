import config from '@/config/env';

// API Configuration
const API_BASE_URL = config.API_BASE_URL;

// Types
export interface Doctor {
  id: string;
  email: string;
  name: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: string;
  doctor_id: string;
  patient_id: string;
  patient_name?: string;
  patient_email?: string;
  session_title?: string;
  title?: string;
  status: 'active' | 'completed' | 'archived' | 'transcribing' | 'failed' | 'recording';
  audio_file_path?: string | null;
  audio_duration?: string | null;
  transcript?: string | null;
  transcription_file_url?: string | null;
  deepgram_request_id?: string | null;
  soap_note?: SOAPNote | null;
  started_at?: string;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  patient?: {
  id: string;
    name: string;
    email: string;
  created_at: string;
  updated_at: string;
  };
  doctor?: {
  id: string;
    email: string;
    name: string;
    password_hash: string;
    is_verified: boolean;
    is_active: boolean;
  created_at: string;
  updated_at: string;
  };
}

export interface SOAPNote {
  id: string;
  session_id: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  created_at: string;
  updated_at: string;
}

export interface RegenerateSOAPNoteResponse {
  session_id: string;
  soap_note: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
  };
  status: string;
}

export interface EmailLog {
  id: string;
  session_id: string;
  recipient_email: string;
  recipient_type: 'doctor' | 'patient';
  subject: string;
  status: 'sent' | 'failed';
  sent_at: string;
}

// Authentication Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  name: string;
  password: string;
  confirm_password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
  confirm_new_password: string;
}

export interface VerifyAccountRequest {
  email: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

// Session Types
export interface StartSessionRequest {
  patient_name: string;
  patient_email?: string;
  session_title?: string;
}

export interface SOAPNoteUpdateRequest {
  section: 'subjective' | 'objective' | 'assessment' | 'plan';
  content: string;
}

// Email Types
export interface SendEmailRequest {
  doctor_email?: string;
  patient_email?: string;
  send_to_patient: boolean;
}

// Audio Upload Response Types
export interface AudioUploadResponse {
  s3_url: string;
  status: string;
  transcription_status: string;
  deepgram_request_id?: string;
  error?: string;
}

// API Response Types
export interface ApiResponse<T> {
  status: boolean;
  message: string;
  data: T;
  status_code: number;
}

export interface PaginatedResponse<T> {
  status: boolean;
  message: string;
  data: T[];
  total_count: number;
  page: number;
  per_page: number;
}

// API Client Class
class ApiClient {
  private baseURL: string;
  private accessToken: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    this.accessToken = localStorage.getItem('access_token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const config: RequestInit = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        console.log('API Error Response:', data);
        
        // Handle 401 Unauthorized - redirect to login
        if (response.status === 401) {
          console.log('Authentication failed, redirecting to login...');
          this.clearAccessToken();
          window.location.href = '/login';
          throw new Error('Authentication failed');
        }
        
        // Handle different error response formats
        const errorMessage = data.detail || data.message || data.error || `HTTP error! status: ${response.status}`;
        const error = new Error(errorMessage);
        (error as any).detail = data.detail;
        (error as any).status = response.status;
        (error as any).response = data;
        throw error;
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  private async uploadFile<T>(
    endpoint: string,
    file: File,
    additionalData?: Record<string, any>
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const formData = new FormData();
    formData.append('audio_file', file);
    
    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    const headers: Record<string, string> = {};
    
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          console.log('Authentication failed during file upload, redirecting to login...');
          this.clearAccessToken();
          window.location.href = '/login';
          throw new Error('Authentication failed');
        }
        throw new Error(data.detail || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('File upload failed:', error);
      throw error;
    }
  }

  setAccessToken(token: string) {
    this.accessToken = token;
    localStorage.setItem('access_token', token);
  }

  clearAccessToken() {
    this.accessToken = null;
    localStorage.removeItem('access_token');
  }

  // Authentication APIs
  async register(data: RegisterRequest): Promise<ApiResponse<Doctor>> {
    return this.request<Doctor>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async verifyAccount(data: VerifyAccountRequest): Promise<ApiResponse<{}>> {
    return this.request<{}>('/auth/verify-account', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async verifyToken(token: string): Promise<ApiResponse<{}>> {
    return this.request<{}>(`/auth/verify-token?token=${token}`, {
      method: 'PATCH',
    });
  }

  async forgotPassword(data: ForgotPasswordRequest): Promise<ApiResponse<{}>> {
    return this.request<{}>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async resetPassword(data: ResetPasswordRequest): Promise<ApiResponse<{}>> {
    return this.request<{}>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(data: LoginRequest): Promise<ApiResponse<AuthTokens>> {
    const response = await this.request<AuthTokens>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    
    if (response.status && response.data.access_token) {
      this.setAccessToken(response.data.access_token);
    }
    
    return response;
  }

  async logout(): Promise<ApiResponse<{}>> {
    const response = await this.request<{}>('/auth/logout', {
      method: 'POST',
    });
    
        this.clearAccessToken();
    return response;
  }

  async getCurrentDoctor(): Promise<ApiResponse<Doctor>> {
    return this.request<Doctor>('/doctor/me');
  }

  // Session APIs
  async startSession(data: StartSessionRequest): Promise<ApiResponse<Session>> {
    return this.request<Session>('/sessions/start', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // NEW: Upload Audio API with transcription integration
  async uploadAudio(sessionId: string, audioFile: File, additionalData?: Record<string, any>): Promise<ApiResponse<AudioUploadResponse>> {
    return this.uploadFile<AudioUploadResponse>(`/sessions/${sessionId}/upload-audio`, audioFile, additionalData);
  }

  async getSession(sessionId: string): Promise<ApiResponse<Session>> {
    return this.request<Session>(`/sessions/${sessionId}`);
  }

  async getSessionAudio(sessionId: string): Promise<ApiResponse<{ audio_url: string }>> {
    return this.request<{ audio_url: string }>(`/sessions/${sessionId}/audio`);
  }

  async getSessionTranscription(sessionId: string): Promise<ApiResponse<{ transcription_url: string }>> {
    return this.request<{ transcription_url: string }>(`/sessions/${sessionId}/transcription`);
  }

  async listSessions(page: number = 1, perPage: number = 10): Promise<PaginatedResponse<Session>> {
    const response = await this.request<Session[]>(`/sessions/?page=${page}&per_page=${perPage}`);
    // The backend returns a listing response with additional pagination fields
    return {
      status: response.status,
      message: response.message,
      data: response.data,
      total_count: (response as any).total_count || response.data.length,
      page: page,
      per_page: perPage
    };
  }

  // SOAP Note APIs
  async getSOAPNote(sessionId: string): Promise<ApiResponse<SOAPNote>> {
    return this.request<SOAPNote>(`/soap/${sessionId}`);
  }

  async updateSOAPSection(
    sessionId: string, 
    section: 'subjective' | 'objective' | 'assessment' | 'plan', 
    content: string
  ): Promise<ApiResponse<SOAPNote>> {
    return this.request<SOAPNote>(`/soap/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify({
        section,
        content
      }),
    });
  }

  async regenerateSOAPNote(sessionId: string, section?: string): Promise<ApiResponse<RegenerateSOAPNoteResponse>> {
    const endpoint = section 
      ? `/soap/${sessionId}/regenerate?section=${section}`
      : `/soap/${sessionId}/regenerate`;
    
    return this.request<RegenerateSOAPNoteResponse>(endpoint, {
      method: 'POST',
    });
  }

  // Email APIs
  async sendEmails(sessionId: string, data: SendEmailRequest): Promise<ApiResponse<EmailLog[]>> {
    return this.request<EmailLog[]>(`/email/send?session_id=${sessionId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getEmailLogs(sessionId: string): Promise<ApiResponse<EmailLog[]>> {
    return this.request<EmailLog[]>(`/email/logs/${sessionId}`);
  }
}

// Create and export API client instance
export const apiClient = new ApiClient(API_BASE_URL);