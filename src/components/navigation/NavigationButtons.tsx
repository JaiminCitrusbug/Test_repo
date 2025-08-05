import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useNavigation } from './NavigationProvider';
import { 
  ArrowLeft, 
  Home, 
  List, 
  Plus
} from 'lucide-react';

interface NavigationButtonsProps {
  showBackButton?: boolean;
  showHomeButton?: boolean;
  showSessionsButton?: boolean;
  showNewSessionButton?: boolean;
  className?: string;
}

export const NavigationButtons: React.FC<NavigationButtonsProps> = ({
  showBackButton = true,
  showHomeButton = true,
  showSessionsButton = true,
  showNewSessionButton = true,
  className = '',
}) => {
  const location = useLocation();
  
  // Safely get navigation context with fallback
  let navigationContext;
  try {
    navigationContext = useNavigation();
  } catch (error) {
    console.warn('NavigationProvider not available, using fallback navigation');
    navigationContext = {
      goBack: () => window.history.back(),
      canGoBack: true,
      breadcrumbs: []
    };
  }
  
  const { goBack, canGoBack } = navigationContext;
  
  const isDashboard = location.pathname === '/dashboard';
  const isSessionsList = location.pathname === '/sessions';

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {/* Back Button - Only show when not on dashboard and can go back */}
      {showBackButton && canGoBack && !isDashboard && (
        <Button
          variant="outline"
          size="sm"
          onClick={goBack}
          className="flex items-center space-x-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </Button>
      )}

      {/* Home Button - Show when not on dashboard */}
      {showHomeButton && !isDashboard && (
        <Button
          variant="outline"
          size="sm"
          asChild
          className="flex items-center space-x-2"
        >
          <Link to="/dashboard">
            <Home className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
        </Button>
      )}

      {/* Sessions Button - Show when not on sessions list */}
      {showSessionsButton && !isSessionsList && (
        <Button
          variant="outline"
          size="sm"
          asChild
          className="flex items-center space-x-2"
        >
          <Link to="/sessions">
            <List className="w-4 h-4" />
            <span>Sessions</span>
          </Link>
        </Button>
      )}

      {/* New Session Button - Show when not on dashboard */}
      {showNewSessionButton && !isDashboard && (
        <Button
          variant="outline"
          size="sm"
          asChild
          className="flex items-center space-x-2"
        >
          <Link to="/dashboard">
            <Plus className="w-4 h-4" />
            <span>New Session</span>
          </Link>
        </Button>
      )}
    </div>
  );
};

// Specialized navigation components for specific contexts
export const SessionDetailNavigation: React.FC = () => (
  <NavigationButtons
    showBackButton={true}
    showHomeButton={true}
    showSessionsButton={true}
    showNewSessionButton={false}
  />
);

export const SessionsListNavigation: React.FC = () => (
  <NavigationButtons
    showBackButton={false}
    showHomeButton={true}
    showSessionsButton={false}
    showNewSessionButton={true}
  />
);

export const DashboardNavigation: React.FC = () => (
  <NavigationButtons
    showBackButton={false}
    showHomeButton={false}
    showSessionsButton={true}
    showNewSessionButton={false}
  />
); 