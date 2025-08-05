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
    getCurrentUser: context.getCurrentUser,
  };
}; 
 