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
  Volume2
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
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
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
    setAudioDuration(0);
    setIsPlaying(false);
    setIsAudioLoading(false);
  }, [currentSession]);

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
  }, [currentSession?.audio_file_path]);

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

      if (response.status) {
        setSoapNote({
          subjective: response.data.subjective || "",
          objective: response.data.objective || "",
          assessment: response.data.assessment || "",
          plan: response.data.plan || ""
        });

        toast({
          title: "SOAP note regenerated",
          description: "All sections have been updated",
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

  const updateSOAPSection = async (section: keyof SOAPNoteData, content: string) => {
    if (!sessionId) return;

    try {
      const response = await apiClient.updateSOAPSection(sessionId, section, content);

      if (response.status) {
        setSoapNote(prev => ({
          ...prev,
          [section]: content
        }));

        toast({
          title: "Section updated",
          description: `${section} section saved`,
        });
      }
    } catch (error: any) {
      console.error('Failed to update SOAP section:', error);
      toast({
        title: "Update failed",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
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
    if (isNaN(seconds) || seconds === 0) return "00:00";
    
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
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
      // Only update progress every 100ms for smoother experience
      const currentTime = audioRef.current.currentTime;
      const duration = audioRef.current.duration;
      
      if (!isNaN(currentTime) && !isNaN(duration)) {
        setAudioProgress(currentTime);
        setAudioDuration(duration);
      }
    }
  };

  const handleAudioLoadedMetadata = () => {
    if (audioRef.current) {
      setAudioDuration(audioRef.current.duration);
      setAudioError(null);
      setIsAudioLoading(false);
      console.log('Audio loaded successfully, duration:', audioRef.current.duration);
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
        return 'Active';
      case 'completed':
        return 'Completed';
      case 'archived':
        return 'Archived';
      case 'transcribing':
        return 'Transcribing';
      case 'failed':
        return 'Failed';
      case 'recording':
        return 'Recording';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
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
          <CardDescription className="text-orange-100">
            Session ID: {currentSession.id}
          </CardDescription>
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
                  Duration: {currentSession.audio_duration}
                </span>
            </div>
            )}
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-gray-600">
                Status: {getStatusDisplay(currentSession.status)}
              </span>
            </div>
            </div>
          </CardContent>
        </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Audio Section */}
        <div className="space-y-6">
          {/* Audio Playback Card */}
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
          ) : (
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                <CardTitle className="flex items-center space-x-2">
                  <Volume2 className="w-5 h-5" />
                  <span>Audio Recording</span>
                </CardTitle>
                <CardDescription className="text-orange-100">
                  Session recording status
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="text-center py-4">
                  <p className="text-gray-600 text-sm">No audio recording available for this session</p>
                  <p className="text-gray-500 text-xs mt-1">Audio will appear here once recorded</p>
      </div>
              </CardContent>
            </Card>
          )}

          {/* Transcription Card */}
          {currentSession.transcript && (
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="w-5 h-5" />
                  <span>Transcription</span>
                </CardTitle>
                <CardDescription className="text-orange-100">
                  AI-generated transcription of the consultation
                </CardDescription>
        </CardHeader>
              <CardContent className="p-6">
                <div className="max-h-64 overflow-y-auto">
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {currentSession.transcript}
                  </p>
          </div>
        </CardContent>
      </Card>
          )}

          {/* Transcription Status Card */}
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

        {/* SOAP Note Section */}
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
                    setSoapNote(prev => ({ ...prev, subjective: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('subjective', e.target.value);
                    }
                  }}
                  placeholder="Patient's symptoms and concerns..."
                  className="min-h-[100px] border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={!isEditing}
                />
            </div>

              {/* Objective */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-medium">Objective</Label>
                <Textarea
                  value={soapNote.objective}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, objective: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('objective', e.target.value);
                    }
                  }}
                  placeholder="Physical examination findings..."
                  className="min-h-[100px] border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={!isEditing}
                />
              </div>

              {/* Assessment */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-medium">Assessment</Label>
                <Textarea
                  value={soapNote.assessment}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, assessment: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('assessment', e.target.value);
                    }
                  }}
                  placeholder="Diagnosis and clinical impression..."
                  className="min-h-[100px] border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={!isEditing}
                />
            </div>

              {/* Plan */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-medium">Plan</Label>
                <Textarea
                  value={soapNote.plan}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, plan: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('plan', e.target.value);
                    }
                  }}
                  placeholder="Treatment plan and follow-up..."
                  className="min-h-[100px] border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={!isEditing}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Email Section */}
      <Card className="border-0 shadow-lg mt-8">
        <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
          <CardTitle className="flex items-center space-x-2">
            <Mail className="w-5 h-5" />
            <span>Send SOAP Note</span>
          </CardTitle>
          <CardDescription className="text-orange-100">
            Email the SOAP note to doctor and patient
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="doctorEmail" className="text-gray-700 font-medium">Doctor Email</Label>
              <Input
                id="doctorEmail"
                type="email"
                placeholder="doctor@example.com"
                value={doctorEmail}
                onChange={(e) => setDoctorEmail(e.target.value)}
                className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
              />
              </div>
            <div className="space-y-2">
              <Label htmlFor="patientEmail" className="text-gray-700 font-medium">Patient Email (for summary)</Label>
              <Input
                id="patientEmail"
                type="email"
                placeholder="patient@example.com"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
              />
            </div>
          </div>
          <Button
            onClick={sendEmails}
            disabled={isSendingEmail || (!doctorEmail.trim() && !patientEmail.trim())}
            className="w-full bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600"
          >
            {isSendingEmail ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending Emails...
              </>
            ) : (
              <>
                <Mail className="w-4 h-4 mr-2" />
                Send SOAP Note
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </ModernLayout>
  );
};

export default SessionPage; 
 