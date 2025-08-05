import { create } from 'zustand';

const useSessionStore = create((set, get) => ({
  // State
  currentSession: null,
  isRecording: false,
  audioBlob: null,
  audioUrl: null,
  recordingDuration: 0,
  recordingStartTime: null,
  isUploading: false,
  uploadProgress: 0,

  // Actions
  startRecording: () => {
    set({
      isRecording: true,
      recordingStartTime: Date.now(),
      recordingDuration: 0,
      audioBlob: null,
      audioUrl: null,
    });
  },

  stopRecording: () => {
    set({
      isRecording: false,
      recordingStartTime: null,
    });
  },

  setAudioBlob: (blob) => {
    const url = URL.createObjectURL(blob);
    set({
      audioBlob: blob,
      audioUrl: url,
    });
  },

  setCurrentSession: (session) => {
    set({ currentSession: session });
  },

  clearSession: () => {
    set({
      currentSession: null,
      isRecording: false,
      audioBlob: null,
      audioUrl: null,
      recordingDuration: 0,
      recordingStartTime: null,
      isUploading: false,
      uploadProgress: 0,
    });
  },

  setUploading: (isUploading, progress = 0) => {
    set({ isUploading, uploadProgress: progress });
  },

  updateRecordingDuration: () => {
    const { recordingStartTime } = get();
    if (recordingStartTime) {
      const duration = Math.floor((Date.now() - recordingStartTime) / 1000);
      set({ recordingDuration: duration });
    }
  },

  // Timer for recording duration
  startRecordingTimer: () => {
    const interval = setInterval(() => {
      get().updateRecordingDuration();
    }, 1000);
    return interval;
  },
}));

export { useSessionStore }; 