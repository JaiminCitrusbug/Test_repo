import React, { createContext, useContext, useEffect, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/stores/appStore';

interface NavigationContextType {
  goBack: () => void;
  canGoBack: boolean;
  breadcrumbs: Array<{ label: string; path: string }>;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

interface NavigationProviderProps {
  children: ReactNode;
}

const NavigationProvider: React.FC<NavigationProviderProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    breadcrumbs,
    canGoBack,
    previousPath,
    setBreadcrumbs,
    setCanGoBack,
    setPreviousPath,
    setCurrentPage,
  } = useAppStore();

  // Update current page when location changes
  useEffect(() => {
    setCurrentPage(location.pathname);
  }, [location.pathname, setCurrentPage]);

  // Handle breadcrumb updates based on route
  useEffect(() => {
    const path = location.pathname;
    const pathSegments = path.split('/').filter(Boolean);
    
    let newBreadcrumbs: Array<{ label: string; path: string }> = [
      { label: 'Home', path: '/dashboard' }
    ];

    if (pathSegments.includes('sessions')) {
      newBreadcrumbs.push({ label: 'Sessions', path: '/sessions' });
      
      if (pathSegments.length > 1) {
        // We're on a specific session page
        newBreadcrumbs.push({ label: 'Session Details', path: path });
      }
    }

    setBreadcrumbs(newBreadcrumbs);
  }, [location.pathname, setBreadcrumbs]);

  const goBack = () => {
    if (previousPath) {
      navigate(previousPath);
      setPreviousPath(null);
      setCanGoBack(false);
    } else {
      navigate('/dashboard');
    }
  };

  const contextValue: NavigationContextType = {
    goBack,
    canGoBack,
    breadcrumbs,
  };

  return (
    <NavigationContext.Provider value={contextValue}>
      {children}
    </NavigationContext.Provider>
  );
};

const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within NavigationProvider');
  }
  return context;
};

export { NavigationProvider, useNavigation }; 