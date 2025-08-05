import React, { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { NavigationButtons } from '@/components/navigation/NavigationButtons';
import { Stethoscope, LogOut } from 'lucide-react';

interface AppLayoutProps {
  children: ReactNode;
  showHeader?: boolean;
  showBreadcrumbs?: boolean;
  showNavigation?: boolean;
  title?: string;
  subtitle?: string;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  showHeader = true,
  showBreadcrumbs = true,
  showNavigation = true,
  title,
  subtitle,
}) => {
  const location = useLocation();
  const { user, logout } = useAuth();
  
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';
  
  if (isAuthPage) {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      {showHeader && (
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-3">
                <Stethoscope className="w-8 h-8 text-blue-600" />
                <h1 className="text-xl font-semibold text-gray-900">
                  Medical SOAP Notes
                </h1>
              </div>
              
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-600">
                  Welcome, {user?.name || 'Doctor'}
                </span>
                
                {showNavigation && (
                  <NavigationButtons />
                )}
                
                <Button
                  variant="outline"
                  onClick={handleLogout}
                  className="flex items-center space-x-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </Button>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumbs */}
        {showBreadcrumbs && <Breadcrumbs />}
        
        {/* Page Title */}
        {(title || subtitle) && (
          <div className="mb-6">
            {title && (
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-gray-600">{subtitle}</p>
            )}
          </div>
        )}
        
        {/* Page Content */}
        {children}
      </main>
    </div>
  );
};

// Specialized layouts for different page types
export const DashboardLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <AppLayout
    title="Dashboard"
    subtitle="Manage your patient sessions and consultations"
    showNavigation={false}
  >
    {children}
  </AppLayout>
);

export const SessionsListLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <AppLayout
    title="Patient Sessions"
    subtitle="View and manage all patient consultation sessions"
  >
    {children}
  </AppLayout>
);

export const SessionDetailLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
  <AppLayout
    title="Session Details"
    subtitle="Record and manage patient consultation"
  >
    {children}
  </AppLayout>
); 