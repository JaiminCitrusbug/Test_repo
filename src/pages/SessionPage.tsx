import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient } from "@/lib/api";
import { useAppStore } from "@/stores/appStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import ModernLayout from "@/components/layout/ModernLayout";
import {
  FileText,
  Mail,
  Edit,
  Loader2,
  RefreshCw,
  ArrowLeft,
  User,
  Calendar,
  Clock,
  Play,
  Pause,
  Volume2,
  Mic,
  Square,
  Copy,
  Check
} from "lucide-react";

interface SOAPNoteData {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

const SessionPage = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [soapNote, setSoapNote] = useState<SOAPNoteData>({
    subjective: "",
    objective: "",
    assessment: "",
    plan: ""
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [doctorEmail, setDoctorEmail] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const finalDurationRef = useRef<number>(0);
  const recordingStartTimeRef = useRef<number>(0);
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const {
    currentSession,
    setCurrentSession,
  } = useAppStore();

  useEffect(() => {
    console.log('SessionPage: Component mounted with sessionId:', sessionId);
    if (sessionId) {
      loadSession();
    } else {
      setError('No session ID provided');
      setIsLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (currentSession?.soap_note) {
      setSoapNote({
        subjective: currentSession.soap_note.subjective || "",
        objective: currentSession.soap_note.objective || "",
        assessment: currentSession.soap_note.assessment || "",
        plan: currentSession.soap_note.plan || ""
      });
    }
    
    // Reset audio state when session changes
    setAudioError(null);
    setAudioProgress(0);
    // Set audio duration from session data if available
    if (currentSession?.audio_duration) {
      const sessionDuration = parseFloat(currentSession.audio_duration);
      if (sessionDuration > 0) {
        setAudioDuration(sessionDuration);
      } else {
        setAudioDuration(0);
      }
    } else {
      setAudioDuration(0);
    }
    setIsPlaying(false);
    setIsAudioLoading(false);
    // Don't reset recording state when session changes - only reset if not currently recording
    if (!isRecording) {
      setIsRecording(false);
      setRecordingDuration(0);
      finalDurationRef.current = 0;
      recordingStartTimeRef.current = 0;
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
    }
  }, [currentSession]);

  // Cleanup recording on unmount
  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
      }
      // Reset recording state
      setRecordingDuration(0);
      finalDurationRef.current = 0;
      recordingStartTimeRef.current = 0;
    };
  }, [mediaRecorder]);

  // Poll for transcription status if session is transcribing
  useEffect(() => {
    let pollInterval: NodeJS.Timeout;
    
    if (currentSession?.status === 'transcribing' && currentSession?.deepgram_request_id) {
      pollInterval = setInterval(() => {
        loadSession(); // Reload session to check transcription status
      }, 5000); // Poll every 5 seconds
    }

    return () => {
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [currentSession?.status, currentSession?.deepgram_request_id]);

  // Debug audio file path
  useEffect(() => {
    if (currentSession?.audio_file_path) {
      console.log('Audio file path (S3 presigned):', currentSession.audio_file_path);
      console.log('Audio proxy URL:', currentSession.audio_file_path);
    } else {
      console.log('No audio file path available for session');
    }
    
    // Debug audio duration from session
    if (currentSession?.audio_duration) {
      const sessionDuration = parseFloat(currentSession.audio_duration);
      console.log('Session audio duration:', sessionDuration, 'type:', typeof sessionDuration);
    } else {
      console.log('No audio duration in session data');
    }
  }, [currentSession?.audio_file_path, currentSession?.audio_duration]);

  // Debug recording duration changes
  useEffect(() => {
    if (isRecording) {
      console.log('Recording duration updated:', recordingDuration);
    }
  }, [recordingDuration, isRecording]);

  const loadSession = async () => {
    if (!sessionId) return;
    
    try {
      console.log('Loading session:', sessionId);
      const response = await apiClient.getSession(sessionId);
      
      if (response.status) {
        console.log('loaded:', response.data);
        setCurrentSession(response.data);
        
        // The backend now returns presigned URLs directly in the session data
        // So we don't need to make additional calls for audio URLs
        // The audio_file_path should already be a CORS-free presigned URL
        console.log('Audio file path (should be presigned):', response.data.audio_file_path);
      } else {
        setError(response.message || 'Failed to load session');
      }
    } catch (error) {
      console.error('Error loading session:', error);
      setError('Failed to load session');
    } finally {
      setIsLoading(false);
    }
  };

  const regenerateSOAPNote = async () => {
    if (!sessionId) return;

    try {
      setIsGenerating(true);
      const response = await apiClient.regenerateSOAPNote(sessionId);

      console.log('Regenerate SOAP note response:', response);

      if (response.status) {
        // Handle the nested soap_note structure from the API response
        const soapNoteData = response.data.soap_note;
        
        console.log('SOAP note data:', soapNoteData);
        
        setSoapNote({
          subjective: soapNoteData.subjective || "",
          objective: soapNoteData.objective || "",
          assessment: soapNoteData.assessment || "",
          plan: soapNoteData.plan || ""
        });

        toast({
          title: "SOAP note regenerated",
          description: "All sections have been updated with new content",
        });
      }
    } catch (error: any) {
      console.error('Failed to regenerate SOAP note:', error);
      toast({
        title: "Regeneration failed",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const sendEmails = async () => {
    if (!sessionId) return;

    if (!doctorEmail.trim() && !patientEmail.trim()) {
      toast({
        title: "Email addresses required",
        description: "Please enter at least one email address",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSendingEmail(true);
      const response = await apiClient.sendEmails(sessionId, {
        doctor_email: doctorEmail || undefined,
        patient_email: patientEmail || undefined,
        send_to_patient: !!patientEmail.trim()
      });

      if (response.status) {
        toast({
          title: "Emails sent",
          description: "SOAP notes have been sent successfully",
        });

        setDoctorEmail("");
        setPatientEmail("");
      }
    } catch (error: any) {
      console.error('Failed to send emails:', error);
      toast({
        title: "Email failed",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const formatDuration = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return "00:00";
    
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(type);
      toast({
        title: "Copied to clipboard",
        description: `${type} has been copied successfully`,
      });
      setTimeout(() => setCopiedText(null), 2000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const formatTranscript = (transcript: string) => {
    if (!transcript) return "";
    
    // Split by lines and format each speaker entry
    const lines = transcript.split('\n').filter(line => line.trim());
    return lines.map(line => {
      // Look for speaker pattern (Speaker X: timestamp)
      const speakerMatch = line.match(/^(Speaker \d+):\s*(\d{2}:\d{2})\s*(.*)/);
      if (speakerMatch) {
        const [, speaker, timestamp, text] = speakerMatch;
        return `${speaker} (${timestamp}): ${text}`;
      }
      
      // Also handle patterns like "Speaker 0 00:00 But then, like, a drain..."
      const altSpeakerMatch = line.match(/^(Speaker \d+)\s+(\d{2}:\d{2})\s+(.*)/);
      if (altSpeakerMatch) {
        const [, speaker, timestamp, text] = altSpeakerMatch;
        return `${speaker} (${timestamp}): ${text}`;
      }
      
      return line;
    }).join('\n');
  };

  const handleAudioPlay = async () => {
    if (audioRef.current) {
      try {
        if (isPlaying) {
          audioRef.current.pause();
          setIsPlaying(false);
        } else {
          // Add a small delay for smoother transition
          await new Promise(resolve => setTimeout(resolve, 50));
          await audioRef.current.play();
          setIsPlaying(true);
        }
      } catch (error) {
        console.error('Audio playback error:', error);
        setAudioError('Failed to play audio');
        toast({
          title: "Audio playback failed",
          description: "Please check if the audio file is available",
          variant: "destructive",
        });
      }
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      // Only update progress, don't override session duration
      const currentTime = audioRef.current.currentTime;
      
      if (!isNaN(currentTime)) {
        setAudioProgress(currentTime);
      }
    }
  };

  const handleAudioLoadedMetadata = () => {
    if (audioRef.current) {
      // Use session's audio duration if available, otherwise use the loaded duration
      const sessionDuration = currentSession?.audio_duration ? parseFloat(currentSession.audio_duration) : null;
      const loadedDuration = audioRef.current.duration;
      
      // Only set duration if session has a valid duration, otherwise keep it as 0
      if (sessionDuration && sessionDuration > 0) {
        setAudioDuration(sessionDuration);
      } else {
        setAudioDuration(0);
      }
      
      setAudioError(null);
      setIsAudioLoading(false);
      console.log('Audio loaded successfully, session duration:', sessionDuration, 'loaded duration:', loadedDuration);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setAudioProgress(0);
  };

  const handleAudioError = (e: any) => {
    console.error('Audio error:', e);
    const error = e.target?.error;
    let errorMessage = 'Failed to load audio file';
    
    if (error) {
      switch (error.code) {
        case MediaError.MEDIA_ERR_NETWORK:
          errorMessage = 'Network error loading audio file';
          break;
        case MediaError.MEDIA_ERR_DECODE:
          errorMessage = 'Audio file format not supported';
          break;
        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
          errorMessage = 'Audio file not supported';
          break;
        default:
          errorMessage = 'Failed to load audio file';
      }
    } else {
      // Check if it's a CORS issue
      const audioSrc = currentSession?.audio_file_path;
      if (audioSrc && audioSrc.includes('s3.amazonaws.com')) {
        errorMessage = 'CORS issue: S3 bucket needs CORS configuration. Please contact support.';
      }
    }
    
    // Only set error if we actually have an audio file path
    if (currentSession?.audio_file_path) {
      setAudioError(errorMessage);
      console.log('Audio error details:', {
        errorCode: error?.code,
        errorMessage: errorMessage,
        audioSrc: currentSession.audio_file_path
      });
    }
    setIsPlaying(false);
    setAudioProgress(0);
    setAudioDuration(0);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      
      // Store the start time for accurate duration calculation
      const startTime = Date.now();
      recordingStartTimeRef.current = startTime; // Set the ref for accurate duration
      
      console.log('Recording started at:', startTime);
      console.log('Recording start time ref set to:', recordingStartTimeRef.current);
      
      recorder.ondataavailable = (event) => {
        chunks.push(event.data);
      };
      
      recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/wav' });
        
        // Calculate accurate duration using stored start time
        const endTime = Date.now();
        const startTime = recordingStartTimeRef.current;
        const accurateDuration = Math.floor((endTime - startTime) / 1000); // Convert to seconds
        
        // Use the most accurate duration available
        const finalDuration = Math.max(accurateDuration, recordingDuration, finalDurationRef.current);
        
        console.log('Recording stopped, accurate duration:', accurateDuration);
        console.log('Recording duration state:', recordingDuration);
        console.log('Final duration ref:', finalDurationRef.current);
        console.log('Final duration to send:', finalDuration);
        console.log('Start time:', startTime);
        console.log('End time:', endTime);
        console.log('Duration in seconds:', accurateDuration);
        
        // Upload the new audio with accurate duration
        try {
          const audioFile = new File([audioBlob], 'recording.wav', { type: 'audio/wav' });
          const response = await apiClient.uploadAudio(sessionId!, audioFile, { duration: finalDuration });
          if (response.status) {
            toast({
              title: "Recording uploaded",
              description: "Your recording has been uploaded successfully",
            });
            // Reload session to get updated audio
            loadSession();
          }
        } catch (error) {
          toast({
            title: "Upload failed",
            description: "Failed to upload recording. Please try again.",
            variant: "destructive",
          });
        } finally {
          // Reset recording state after upload attempt
          setRecordingDuration(0);
          finalDurationRef.current = 0;
          recordingStartTimeRef.current = 0;
        }
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingDuration(0);
      finalDurationRef.current = 0; // Reset the ref as well
      
      // Start the timer immediately
      const startTimer = () => {
        const currentTime = Date.now();
        const startTime = recordingStartTimeRef.current;
        const elapsedSeconds = Math.floor((currentTime - startTime) / 1000);
        
        if (elapsedSeconds >= 0) {
          setRecordingDuration(elapsedSeconds);
          finalDurationRef.current = elapsedSeconds;
        }
      };
      
      // Call timer function immediately and then set interval
      startTimer();
      
      // Start recording timer with proper interval
      recordingIntervalRef.current = setInterval(() => {
        const currentTime = Date.now();
        const startTime = recordingStartTimeRef.current;
        const elapsedSeconds = Math.floor((currentTime - startTime) / 1000);
        
        console.log('Timer update - elapsed seconds:', elapsedSeconds);
        console.log('Current time:', currentTime);
        console.log('Start time:', startTime);
        
        if (elapsedSeconds >= 0) {
          setRecordingDuration(elapsedSeconds);
          finalDurationRef.current = elapsedSeconds;
        }
      }, 1000); // Update every 1 second for accurate display
      
      toast({
        title: "Recording started",
        description: "Your session is now being recorded",
      });
    } catch (error) {
      console.error('Failed to start recording:', error);
      toast({
        title: "Recording failed",
        description: "Please allow microphone access and try again",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      console.log('Stopping recording, current duration:', recordingDuration);
      console.log('Final duration ref:', finalDurationRef.current);
      
      // Stop the timer first
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
        console.log('Timer interval cleared');
      }
      
      // Stop the media recorder
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      
      // Don't reset duration immediately - let the onstop handler use it
      // The duration will be reset after the upload is complete
      
      toast({
        title: "Recording stopped",
        description: "Processing your recording...",
      });
    }
  };

  const getTranscriptionStatusText = () => {
    switch (currentSession?.status) {
      case 'transcribing':
        return 'Transcription in progress...';
      case 'completed':
        return 'Transcription completed';
      case 'failed':
        return 'Transcription failed';
      default:
        return 'No transcription available';
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'active':
        return { text: 'Active', color: 'text-blue-600' };
      case 'completed':
        return { text: 'Completed', color: 'text-green-600' };
      case 'archived':
        return { text: 'Archived', color: 'text-gray-600' };
      case 'transcribing':
        return { text: 'Transcribing', color: 'text-orange-600' };
      case 'failed':
        return { text: 'Failed', color: 'text-red-600' };
      case 'recording':
        return { text: 'Recording', color: 'text-purple-600' };
      default:
        return { text: status.charAt(0).toUpperCase() + status.slice(1), color: 'text-gray-600' };
    }
  };

  if (isLoading) {
    return (
      <ModernLayout title="Session Details">
        <div className="text-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500 mx-auto mb-4" />
          <p className="text-gray-600">Loading session...</p>
        </div>
      </ModernLayout>
    );
  }

  if (error) {
    return (
      <ModernLayout title="Session Details">
        <div className="text-center py-8">
          <p className="text-red-600">{error}</p>
          <Button onClick={() => navigate("/sessions")} className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Sessions
          </Button>
        </div>
      </ModernLayout>
    );
  }

  if (!currentSession) {
    return (
      <ModernLayout title="Session Details">
        <div className="text-center py-8">
          <p className="text-gray-600">Session not found</p>
          <Button onClick={() => navigate("/sessions")} className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Sessions
          </Button>
        </div>
      </ModernLayout>
    );
  }

  return (
    <ModernLayout title="Session Details">
      {/* Session Info Card */}
      <Card className="border-0 shadow-lg mb-8">
        <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
          <CardTitle className="flex items-center space-x-2">
            <User className="w-5 h-5" />
            <span>Patient: {currentSession.patient?.name || currentSession.patient_name || 'Unknown Patient'}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-gray-600">
                Created: {new Date(currentSession.created_at).toLocaleDateString()}
              </span>
            </div>
            {currentSession.audio_duration && (
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-orange-500" />
                <span className="text-sm text-gray-600">
                  Duration: {formatDuration(parseFloat(currentSession.audio_duration) || 0)}
                </span>
              </div>
            )}
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-orange-500" />
              <span className={`text-sm ${getStatusDisplay(currentSession.status).color}`}>
                Status: {getStatusDisplay(currentSession.status).text}
              </span>
            </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Audio Section */}
          <div className="space-y-6">
            {/* Audio Playback Card - Only show if audio file exists */}
            {currentSession.audio_file_path ? (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                  <CardTitle className="flex items-center space-x-2">
                    <Volume2 className="w-5 h-5" />
                    <span>Audio Playback</span>
                  </CardTitle>
                  <CardDescription className="text-orange-100">
                    Listen to the recorded consultation
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <audio
                    ref={audioRef}
                    src={currentSession.audio_file_path}
                    onTimeUpdate={handleAudioTimeUpdate}
                    onLoadedMetadata={handleAudioLoadedMetadata}
                    onEnded={handleAudioEnded}
                    onError={handleAudioError}
                    onCanPlay={() => setAudioError(null)}
                    onLoadStart={() => setIsAudioLoading(true)}
                    preload="metadata"
                    crossOrigin="anonymous"
                    className="hidden"
                  />
                  
                  <div className="space-y-4">
                    {audioError ? (
                      <div className="text-center py-4">
                        <p className="text-red-600 text-sm">{audioError}</p>
                        <p className="text-gray-500 text-xs mt-1">Audio file may not be available</p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <Button
                            onClick={handleAudioPlay}
                            disabled={audioError !== null || isAudioLoading}
                            className="bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600 disabled:opacity-50 transition-all duration-200 ease-in-out transform hover:scale-105 active:scale-95"
                          >
                            {isAudioLoading ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Loading...
                              </>
                            ) : isPlaying ? (
                              <>
                                <Pause className="w-4 h-4 mr-2" />
                                Pause
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4 mr-2" />
                                Play
                              </>
                            )}
                          </Button>
                          <span className="text-sm text-gray-600 font-mono">
                            {formatDuration(audioProgress)} / {formatDuration(audioDuration)}
                          </span>
                        </div>
                        
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-orange-400 to-orange-500 h-2 rounded-full transition-all duration-200 ease-out"
                            style={{ 
                              width: `${audioDuration > 0 ? (audioProgress / audioDuration) * 100 : 0}%`,
                              minWidth: '0%'
                            }}
                          ></div>
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* Continue Recording Card - Only show for recording status when no audio exists */}
            {currentSession.status === 'recording' && !currentSession.audio_file_path && (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-blue-100 to-blue-200 text-blue-800">
                  <CardTitle className="flex items-center space-x-2">
                    <Mic className="w-5 h-5" />
                    <span>Start Recording</span>
                  </CardTitle>
                  <CardDescription className="text-blue-600">
                    Begin recording your consultation
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {isRecording ? (
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-4 mb-4">
                          <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                          <span className="text-lg font-mono text-red-600 font-bold animate-pulse">
                            {formatDuration(recordingDuration)}
                          </span>
                        </div>
                        <Button
                          onClick={stopRecording}
                          className="bg-red-500 hover:bg-red-600 text-white"
                        >
                          <Square className="w-4 h-4 mr-2" />
                          Stop Recording
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <p className="text-gray-600 mb-4">Click the button below to start recording</p>
                        <Button
                          onClick={startRecording}
                          className="bg-gradient-to-r from-blue-100 to-blue-200 hover:from-blue-200 hover:to-blue-300 text-blue-800 border border-blue-300"
                        >
                          <Mic className="w-4 h-4 mr-2" />
                          Start Recording
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Continue Recording Card - Only show for recording status when audio exists */}
            {currentSession.status === 'recording' && currentSession.audio_file_path && (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-blue-100 to-blue-200 text-blue-800">
                  <CardTitle className="flex items-center space-x-2">
                    <Mic className="w-5 h-5" />
                    <span>Continue Recording</span>
                  </CardTitle>
                  <CardDescription className="text-blue-600">
                    Continue recording your consultation
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {isRecording ? (
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-4 mb-4">
                          <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                          <span className="text-lg font-mono text-red-600 font-bold animate-pulse">
                            {formatDuration(recordingDuration)}
                          </span>
                        </div>
                        <Button
                          onClick={stopRecording}
                          className="bg-red-500 hover:bg-red-600 text-white"
                        >
                          <Square className="w-4 h-4 mr-2" />
                          Stop Recording
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <p className="text-gray-600 mb-4">Click the button below to continue recording</p>
                        <Button
                          onClick={startRecording}
                          className="bg-gradient-to-r from-blue-100 to-blue-200 hover:from-blue-200 hover:to-blue-300 text-blue-800 border border-blue-300"
                        >
                          <Mic className="w-4 h-4 mr-2" />
                          Start Recording
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Transcription Card - Only show for non-recording status */}
            {currentSession.transcript && currentSession.status !== 'recording' && (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-5 h-5" />
                      <span>Transcription</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(formatTranscript(currentSession.transcript || ""), "transcript")}
                      className="border-white text-white hover:bg-white hover:text-orange-500 bg-white/10"
                    >
                      {copiedText === "transcript" ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </CardTitle>
                  <CardDescription className="text-orange-100">
                    AI-generated transcription of the consultation
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="max-h-64 overflow-y-auto">
                    <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                      {formatTranscript(currentSession.transcript)}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Transcription Status Card - Only show for non-recording status */}
            {currentSession?.status === 'transcribing' && (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                  <CardTitle className="flex items-center space-x-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Transcription Status</span>
                  </CardTitle>
        </CardHeader>
                <CardContent className="p-6">
                  <div className="text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-orange-500 mx-auto mb-2" />
                    <p className="text-gray-600">{getTranscriptionStatusText()}</p>
              </div>
                </CardContent>
              </Card>
            )}
            </div>

          {/* SOAP Note Section - Only show for non-recording status */}
          {currentSession.status !== 'recording' && (
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-5 h-5" />
                    <span>SOAP Note</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(!isEditing)}
                      className="border-white text-white hover:bg-white hover:text-orange-500 bg-white/10"
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      {isEditing ? "Done" : "Edit"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(
                        `SOAP Note\n\nSubjective:\n${soapNote.subjective}\n\nObjective:\n${soapNote.objective}\n\nAssessment:\n${soapNote.assessment}\n\nPlan:\n${soapNote.plan}`,
                        "soap_note"
                      )}
                      className="border-white text-white hover:bg-white hover:text-orange-500 bg-white/10"
                    >
                      {copiedText === "soap_note" ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={regenerateSOAPNote}
                      disabled={isGenerating}
                      className="border-white text-white hover:bg-white hover:text-orange-500 bg-white/10"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </CardTitle>
                <CardDescription className="text-orange-100">
                  AI-generated medical notes
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {/* Subjective */}
                  <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">Subjective</Label>
                    <Textarea
                      value={soapNote.subjective}
                      onChange={(e) => {
                        if (isEditing) {
                          setSoapNote(prev => ({ ...prev, subjective: e.target.value }));
                        }
                      }}
                      disabled={!isEditing}
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>

                  {/* Objective */}
                  <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">Objective</Label>
                    <Textarea
                      value={soapNote.objective}
                      onChange={(e) => {
                        if (isEditing) {
                          setSoapNote(prev => ({ ...prev, objective: e.target.value }));
                        }
                      }}
                      disabled={!isEditing}
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>

                  {/* Assessment */}
                  <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">Assessment</Label>
                    <Textarea
                      value={soapNote.assessment}
                      onChange={(e) => {
                        if (isEditing) {
                          setSoapNote(prev => ({ ...prev, assessment: e.target.value }));
                        }
                      }}
                      disabled={!isEditing}
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>

                  {/* Plan */}
                  <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">Plan</Label>
                    <Textarea
                      value={soapNote.plan}
                      onChange={(e) => {
                        if (isEditing) {
                          setSoapNote(prev => ({ ...prev, plan: e.target.value }));
                        }
                      }}
                      disabled={!isEditing}
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Email Section - Only show for non-recording status */}
          {currentSession.status !== 'recording' && (
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                <CardTitle className="flex items-center space-x-2">
                  <Mail className="w-5 h-5" />
                  <span>Send Emails</span>
                </CardTitle>
                <CardDescription className="text-orange-100">
                  Send SOAP notes to doctor and patient
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="doctorEmail" className="text-gray-700 font-medium">Doctor Email (for full SOAP note)</Label>
                    <Input
                      id="doctorEmail"
                      type="email"
                      value={doctorEmail}
                      onChange={(e) => setDoctorEmail(e.target.value)}
                      placeholder="doctor@example.com"
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="patientEmail" className="text-gray-700 font-medium">Patient Email (for summary)</Label>
                    <Input
                      id="patientEmail"
                      type="email"
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      placeholder="patient@example.com"
                      className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    />
                  </div>
                  <Button
                    onClick={sendEmails}
                    disabled={isSendingEmail}
                    className="w-full bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600"
                  >
                    {isSendingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Mail className="w-4 h-4 mr-2" />
                        Send Emails
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
    </div>
    </ModernLayout>
  );
};

export default SessionPage; 
 