import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiClient, Doctor } from '@/lib/api';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: Doctor | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (email: string, name: string, password: string, confirmPassword: string) => Promise<void>;
  getCurrentUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<Doctor | null>(null);

  useEffect(() => {
    // Check if user is logged in from localStorage
    const token = localStorage.getItem('access_token');
    
    if (token) {
      // Verify token and get current user
      getCurrentUser();
    } else {
      setIsLoading(false);
    }
  }, []);

  const getCurrentUser = async () => {
    try {
      const response = await apiClient.getCurrentDoctor();
      if (response.status && response.data) {
        setUser(response.data);
        setIsAuthenticated(true);
      } else {
        // Token is invalid, clear it
        apiClient.clearAccessToken();
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch (error) {
      console.error('Failed to get current user:', error);
      apiClient.clearAccessToken();
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string): Promise<void> => {
    setIsLoading(true);
    
    try {
      const response = await apiClient.login({ email, password });
      
      if (response.status && response.data.access_token) {
        apiClient.setAccessToken(response.data.access_token);
        await getCurrentUser();
      } else {
        throw new Error('Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, name: string, password: string, confirmPassword: string): Promise<void> => {
    setIsLoading(true);
    
    try {
      const response = await apiClient.register({ 
        email, 
        name, 
        password, 
        confirm_password: confirmPassword 
      });
      
      if (response.status) {
        // Registration successful, but user needs to verify email
        // Don't automatically log them in
        setIsAuthenticated(false);
        setUser(null);
      } else {
        throw new Error('Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await apiClient.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      apiClient.clearAccessToken();
      setIsAuthenticated(false);
      setUser(null);
    }
  };

  const value: AuthContextType = {
    isAuthenticated,
    isLoading,
    user,
    login,
    logout,
    register,
    getCurrentUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}; 
 