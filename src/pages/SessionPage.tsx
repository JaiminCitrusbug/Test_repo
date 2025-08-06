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
  Mic,
  Square,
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
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [doctorEmail, setDoctorEmail] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [transcriptionStatus, setTranscriptionStatus] = useState<string>('idle');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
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
    checkMicrophonePermission();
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

  const checkMicrophonePermission = async () => {
    try {
      if (navigator.permissions) {
        await navigator.permissions.query({ name: 'microphone' as PermissionName });
      }
    } catch (error) {
      console.error('Error checking microphone permission:', error);
    }
  };

  const loadSession = async () => {
    if (!sessionId) {
      setError('No session ID provided');
      setIsLoading(false);
      return;
    }

    try {
      console.log('SessionPage: Loading session:', sessionId);
      setIsLoading(true);
      setError(null);

      const response = await apiClient.getSession(sessionId);
      console.log('SessionPage: API response:', response);

      if (response.status) {
        setCurrentSession(response.data);
        console.log('SessionPage: Session loaded:', response.data);
        
        // Update transcription status based on session status
        if (response.data.status === 'transcribing') {
          setTranscriptionStatus('processing');
        } else if (response.data.status === 'completed' && response.data.transcript) {
          setTranscriptionStatus('completed');
        } else if (response.data.status === 'failed') {
          setTranscriptionStatus('failed');
        }
      } else {
        throw new Error(response.message || 'Failed to load session');
      }
    } catch (error: any) {
      console.error('SessionPage: Failed to load session:', error);
      setError(error.message || 'Failed to load session');
      toast({
        title: "Failed to load session",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop()); // Stop the stream immediately
      // setMicPermission('granted'); // This line is removed
      return true;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      // setMicPermission('denied'); // This line is removed
      toast({
        title: "Microphone access required",
        description: "Please allow microphone access to record audio",
        variant: "destructive",
      });
      return false;
    }
  };

  const startRecording = async () => {
    if (!sessionId) return;

    const hasPermission = await requestMicrophonePermission();
    if (!hasPermission) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        await uploadAudio(audioBlob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingDuration(0);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      toast({
        title: "Recording started",
        description: "Recording patient consultation...",
      });
    } catch (error: any) {
      console.error('Failed to start recording:', error);
      toast({
        title: "Recording failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      toast({
        title: "Recording stopped",
        description: "Processing audio and starting transcription...",
      });
    }
  };

  const uploadAudio = async (audioBlob: Blob) => {
    if (!sessionId) return;

    try {
      setIsUploading(true);
      
      // Convert blob to file
      const audioFile = new File([audioBlob], `session_${sessionId}_${Date.now()}.wav`, {
        type: 'audio/wav'
      });

      console.log('SessionPage: Uploading audio file:', audioFile.name);
      
      const response = await apiClient.uploadAudio(sessionId, audioFile);
      console.log('SessionPage: Upload response:', response);

      if (response.status) {
        toast({
          title: "Audio uploaded successfully",
          description: "Transcription in progress...",
        });

        // Update session with new audio file path
        if (currentSession) {
          setCurrentSession({
            ...currentSession,
            audio_file_path: response.data.s3_url,
            status: 'transcribing' as const,
            deepgram_request_id: response.data.deepgram_request_id
          });
        }

        setTranscriptionStatus('processing');
      } else {
        throw new Error(response.message || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Failed to upload audio:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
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
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAudioPlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      setAudioProgress(audioRef.current.currentTime);
    }
  };

  const handleAudioLoadedMetadata = () => {
    if (audioRef.current) {
      setAudioDuration(audioRef.current.duration);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setAudioProgress(0);
  };

  const getTranscriptionStatusText = () => {
    switch (transcriptionStatus) {
      case 'processing':
        return 'Transcription in progress...';
      case 'completed':
        return 'Transcription completed';
      case 'failed':
        return 'Transcription failed';
      default:
        return 'No transcription available';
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
            <span>{currentSession.patient_name}</span>
          </CardTitle>
          <CardDescription className="text-orange-100">
            Session Details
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
                Status: {currentSession.status}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Audio Section */}
        <div className="space-y-6">
          {/* Audio Recording Card */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
              <CardTitle className="flex items-center space-x-2">
                <Mic className="w-5 h-5" />
                <span>Audio Recording</span>
              </CardTitle>
              <CardDescription className="text-orange-100">
                Record patient consultation audio
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              {isRecording ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <div className="w-8 h-8 bg-red-500 rounded-full animate-pulse"></div>
                  </div>
                  <p className="text-gray-600">Recording in progress...</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Duration: {formatDuration(recordingDuration)}
                  </p>
                  <Button
                    onClick={stopRecording}
                    className="mt-4 bg-red-500 hover:bg-red-600"
                  >
                    <Square className="w-4 h-4 mr-2" />
                    Stop Recording
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Mic className="w-8 h-8 text-gray-400" />
                  </div>
                  <p className="text-gray-600">
                    {isUploading ? "Uploading audio..." : "Ready to record"}
                  </p>
                  {isUploading && (
                    <div className="mt-4">
                      <Loader2 className="w-6 h-6 animate-spin text-orange-500 mx-auto" />
                    </div>
                  )}
                  <Button
                    onClick={startRecording}
                    disabled={isUploading || currentSession.status === 'completed'}
                    className="mt-4 bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600"
                  >
                    <Mic className="w-4 h-4 mr-2" />
                    {isUploading ? "Uploading..." : "Start Recording"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audio Playback Card */}
          {currentSession.audio_file_path && (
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
                  className="hidden"
                />
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Button
                      onClick={handleAudioPlay}
                      className="bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600"
                    >
                      {isPlaying ? (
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
                    <span className="text-sm text-gray-600">
                      {formatDuration(audioProgress)} / {formatDuration(audioDuration)}
                    </span>
                  </div>
                  
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-orange-400 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${audioDuration > 0 ? (audioProgress / audioDuration) * 100 : 0}%` }}
                    ></div>
                  </div>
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
          {transcriptionStatus === 'processing' && (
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
                  className="border-white text-white hover:bg-white hover:text-orange-500"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  {isEditing ? "Done" : "Edit"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={regenerateSOAPNote}
                  disabled={isGenerating}
                  className="border-white text-white hover:bg-white hover:text-orange-500"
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
 