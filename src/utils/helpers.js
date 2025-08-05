import { format, formatDistanceToNow } from 'date-fns';

// Format date for display
export const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return format(date, 'MMM dd, yyyy HH:mm');
  } catch (error) {
    return 'Invalid date';
  }
};

// Format relative time
export const formatRelativeTime = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return formatDistanceToNow(date, { addSuffix: true });
  } catch (error) {
    return 'Invalid date';
  }
};

// Format duration from seconds to MM:SS
export const formatDuration = (seconds) => {
  if (!seconds && seconds !== 0) return '00:00';
  
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// Format file size
export const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Validate email
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate required fields
export const validateRequired = (value, fieldName) => {
  if (!value || value.trim() === '') {
    return `${fieldName} is required`;
  }
  return null;
};

// Get session status color
export const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'recording':
      return 'text-warning-600 bg-warning-50';
    case 'transcribing':
      return 'text-primary-600 bg-primary-50';
    case 'processing':
      return 'text-warning-600 bg-warning-50';
    case 'completed':
      return 'text-success-600 bg-success-50';
    case 'failed':
      return 'text-error-600 bg-error-50';
    default:
      return 'text-gray-600 bg-gray-50';
  }
};

// Get session status icon
export const getStatusIcon = (status) => {
  switch (status?.toLowerCase()) {
    case 'recording':
      return 'mic';
    case 'transcribing':
      return 'loader-2';
    case 'processing':
      return 'cpu';
    case 'completed':
      return 'check-circle';
    case 'failed':
      return 'x-circle';
    default:
      return 'circle';
  }
};

// Debounce function
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// Generate a unique ID
export const generateId = () => {
  return Math.random().toString(36).substr(2, 9);
};

// Truncate text
export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substr(0, maxLength) + '...';
};

// Capitalize first letter
export const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

// Format SOAP section title
export const formatSOAPSection = (section) => {
  const sections = {
    subjective: 'Subjective',
    objective: 'Objective',
    assessment: 'Assessment',
    plan: 'Plan',
  };
  return sections[section] || capitalize(section);
};

// Check if audio is supported
export const isAudioSupported = () => {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
};

// Get audio MIME type
export const getAudioMimeType = () => {
  const types = [
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'audio/wav',
  ];
  
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  
  return 'audio/webm'; // fallback
}; 