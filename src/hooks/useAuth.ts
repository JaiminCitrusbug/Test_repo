import { useAuthContext } from '@/contexts/AuthContext';

export const useAuth = () => {
  const context = useAuthContext();

  return {
    isAuthenticated: context.isAuthenticated,
    isLoading: context.isLoading,
    user: context.user,
    login: context.login,
    logout: context.logout,
    register: context.register,
    signup: context.register, // Alias for register function
    getCurrentUser: context.getCurrentUser,
  };
}; 
 