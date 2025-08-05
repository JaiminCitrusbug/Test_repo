import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { useNavigation } from './NavigationProvider';

export const Breadcrumbs: React.FC = () => {
  // Safely get navigation context with fallback
  let breadcrumbs;
  try {
    const navigation = useNavigation();
    breadcrumbs = navigation.breadcrumbs;
  } catch (error) {
    console.warn('NavigationProvider not available, hiding breadcrumbs');
    return null;
  }

  if (breadcrumbs.length <= 1) {
    return null;
  }

  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-4">
      {breadcrumbs.map((breadcrumb, index) => (
        <React.Fragment key={breadcrumb.path}>
          {index === 0 ? (
            <Link
              to={breadcrumb.path}
              className="flex items-center space-x-1 hover:text-blue-600 transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>{breadcrumb.label}</span>
            </Link>
          ) : (
            <Link
              to={breadcrumb.path}
              className="hover:text-blue-600 transition-colors"
            >
              {breadcrumb.label}
            </Link>
          )}
          {index < breadcrumbs.length - 1 && (
            <ChevronRight className="w-4 h-4 text-gray-400" />
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}; 