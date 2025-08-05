import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient } from "@/lib/api";
import { useAppStore } from "@/stores/appStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Mic,
  Square,
  FileText,
  Mail,
  Edit,
  Check,
  Loader2,
  RefreshCw,
  ArrowLeft,
  LogOut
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
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [error, setError] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const {
    currentSession,
    setCurrentSession,
  } = useAppStore();

  const handleLogout = () => {
    // Clear auth data
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Redirect to login
    navigate('/login');
    toast({
      title: "Logged out",
      description: "You have been successfully logged out",
    });
  };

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

  const checkMicrophonePermission = async () => {
    try {
      if (navigator.permissions) {
        const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setMicPermission(permission.state);
        
        permission.onchange = () => {
          setMicPermission(permission.state);
        };
      } else {
        // Fallback for browsers that don't support permissions API
        setMicPermission('prompt');
      }
    } catch (error) {
      console.error('Error checking microphone permission:', error);
      setMicPermission('prompt');
    }
  };

  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        } 
      });
      
      // Stop the stream immediately after getting permission
      stream.getTracks().forEach(track => track.stop());
      setMicPermission('granted');
      
      toast({
        title: "Microphone permission granted",
        description: "You can now start recording",
      });
      
      return true;
    } catch (error: any) {
      console.error('Failed to get microphone permission:', error);
      setMicPermission('denied');
      
      let errorMessage = "Failed to get microphone permission";
      
      if (error.name === 'NotAllowedError') {
        errorMessage = "Microphone access denied. Please allow microphone permissions in your browser settings.";
      } else if (error.name === 'NotFoundError') {
        errorMessage = "No microphone found. Please connect a microphone and try again.";
      } else if (error.name === 'NotReadableError') {
        errorMessage = "Microphone is already in use by another application.";
      } else if (error.name === 'OverconstrainedError') {
        errorMessage = "Microphone doesn't meet the required specifications.";
      } else if (error.name === 'TypeError') {
        errorMessage = "Microphone access is not supported in this browser.";
      }
      
      toast({
        title: "Microphone permission failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      return false;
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

  const startRecording = async () => {
    try {
      // First, check if we can access the microphone
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        } 
      });
      
      // Try to find a supported MIME type
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/mp4';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = 'audio/wav';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
              mimeType = '';
            }
          }
        }
      }
      
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        console.log('Data available event triggered, data size:', event.data.size);
        audioChunksRef.current.push(event.data);
      };

      // Add a fallback timeout in case onstop doesn't fire
      const fallbackTimeout = setTimeout(() => {
        if (isRecording && mediaRecorderRef.current) {
          console.log('Fallback: Forcing stop after timeout');
          try {
            mediaRecorderRef.current.stop();
          } catch (error) {
            console.error('Fallback stop failed:', error);
          }
        }
      }, 5000); // 5 second fallback

      mediaRecorder.onstop = async () => {
        clearTimeout(fallbackTimeout); // Clear the fallback timeout
        console.log('MediaRecorder stop event triggered');
        console.log('Total audio chunks:', audioChunksRef.current.length);
        
        const audioBlob = new Blob(audioChunksRef.current, { 
          type: mimeType || 'audio/webm' 
        });
        
        console.log('Audio blob created, size:', audioBlob.size, 'type:', audioBlob.type);
        
        // Clear the chunks array
        audioChunksRef.current = [];
        
        // Upload the audio
        await uploadAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      toast({
        title: "Recording started",
        description: "Recording in progress...",
      });
    } catch (error: any) {
      console.error('Failed to start recording:', error);
      
      let errorMessage = "Failed to start recording";
      
      if (error.name === 'NotAllowedError') {
        errorMessage = "Microphone access denied. Please allow microphone permissions and try again.";
      } else if (error.name === 'NotFoundError') {
        errorMessage = "No microphone found. Please connect a microphone and try again.";
      } else if (error.name === 'NotReadableError') {
        errorMessage = "Microphone is already in use by another application.";
      } else if (error.name === 'OverconstrainedError') {
        errorMessage = "Microphone doesn't meet the required specifications.";
      } else if (error.name === 'TypeError') {
        errorMessage = "Microphone access is not supported in this browser.";
      }
      
      toast({
        title: "Recording failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    console.log('stopRecording called, isRecording:', isRecording, 'mediaRecorder:', !!mediaRecorderRef.current);
    
    if (mediaRecorderRef.current && isRecording) {
      console.log('Stopping MediaRecorder...');
      
      try {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach(track => {
          console.log('Stopping track:', track.kind);
          track.stop();
        });
        
        setIsRecording(false);
        
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        toast({
          title: "Recording stopped",
          description: "Processing audio...",
        });
        
        console.log('Recording stopped successfully');
      } catch (error) {
        console.error('Error stopping recording:', error);
        setIsRecording(false);
        
        toast({
          title: "Error stopping recording",
          description: "Please try again",
          variant: "destructive",
        });
      }
    } else {
      console.log('Cannot stop recording - not currently recording or no MediaRecorder');
    }
  };

  const uploadAudio = async (audioBlob: Blob) => {
    if (!sessionId) {
      console.error('No sessionId available for upload');
      return;
    }
    
    console.log('Starting audio upload for session:', sessionId);
    console.log('Audio blob size:', audioBlob.size, 'bytes');
    console.log('Audio blob type:', audioBlob.type);
    
    try {
      setIsUploading(true);
      
      // Determine file extension based on MIME type
      let fileExtension = 'webm';
      let mimeType = 'audio/webm';
      
      if (audioBlob.type.includes('mp4')) {
        fileExtension = 'mp4';
        mimeType = 'audio/mp4';
      } else if (audioBlob.type.includes('wav')) {
        fileExtension = 'wav';
        mimeType = 'audio/wav';
      }
      
      console.log('Creating audio file with extension:', fileExtension, 'and MIME type:', mimeType);
      
      const audioFile = new File([audioBlob], `recording.${fileExtension}`, { type: mimeType });
      console.log('Audio file created:', audioFile.name, 'Size:', audioFile.size);
      
      console.log('Calling uploadAudio API...');
      const response = await apiClient.uploadAudio(sessionId, audioFile);
      
      console.log('Upload response:', response);
      
      if (response.status) {
        setCurrentSession(response.data);
        toast({
          title: "Audio uploaded successfully",
          description: "Transcription and SOAP note generation in progress...",
        });
        
        // Load updated session data
        await loadSession();
      } else {
        throw new Error(response.message || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Failed to upload audio:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      
      let errorMessage = "Upload failed. Please try again later.";
      
      if (error.message) {
        errorMessage = error.message;
      } else if (error.name === 'TypeError') {
        errorMessage = "Network error. Please check your connection.";
      } else if (error.status === 413) {
        errorMessage = "Audio file too large. Please record a shorter audio.";
      } else if (error.status === 401) {
        errorMessage = "Authentication failed. Please log in again.";
      }
      
      toast({
        title: "Upload failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const regenerateSOAPNote = async (section?: string) => {
    if (!sessionId) return;
    
    try {
      setIsGenerating(true);
      const response = await apiClient.regenerateSOAPNote(sessionId, section);
      
      if (response.status) {
        setSoapNote({
          subjective: response.data.subjective || "",
          objective: response.data.objective || "",
          assessment: response.data.assessment || "",
          plan: response.data.plan || ""
        });
        
        toast({
          title: "SOAP note regenerated",
          description: section ? `${section} section updated` : "All sections updated",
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
            <p className="text-gray-600">Loading session...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-8">
            <p className="text-red-600">{error}</p>
            <Button onClick={() => navigate("/sessions")} className="mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Sessions
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentSession) {
  return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-8">
            <p className="text-gray-600">Session not found</p>
            <Button onClick={() => navigate("/sessions")} className="mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Sessions
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/sessions")}
                className="flex items-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Sessions</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/dashboard")}
                className="flex items-center space-x-2"
              >
                <span>Dashboard</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="flex items-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </Button>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">
                Session: {currentSession?.patient_name || 'Loading...'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Session Details</h2>
          <p className="text-gray-600">Record and manage patient consultation</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Recording Section */}
      <Card className="shadow-lg">
          <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Mic className="w-5 h-5" />
            <span>Audio Recording</span>
          </CardTitle>
          <CardDescription>
            Record patient consultation audio
          </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
          {!currentSession.audio_file_path ? (
            <div className="space-y-4">
              <div className="text-center py-8">
                {isRecording ? (
                  <div className="space-y-4">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                      <div className="w-8 h-8 bg-red-600 rounded-full animate-pulse"></div>
                    </div>
                    <p className="text-lg font-medium text-red-600">Recording...</p>
                    <p className="text-2xl font-mono text-gray-900">
                      {formatDuration(recordingDuration)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
                      <Mic className="w-8 h-8 text-gray-400" />
                    </div>
                    <p className="text-gray-600">Ready to record</p>
                    {micPermission === 'denied' && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <p className="text-sm text-red-600 font-medium mb-2">
                          Microphone access denied
                        </p>
                        <p className="text-xs text-red-500">
                          Please allow microphone permissions in your browser settings and refresh the page.
                        </p>
                      </div>
                    )}
                    {micPermission === 'prompt' && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <p className="text-sm text-blue-600 font-medium mb-2">
                          Microphone permission required
                        </p>
                        <p className="text-xs text-blue-500">
                          Click "Start Recording" to allow microphone access for audio recording.
                        </p>
                      </div>
                    )}
                    {micPermission === 'granted' && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <p className="text-sm text-green-600 font-medium mb-2">
                          Microphone ready
                        </p>
                        <p className="text-xs text-green-500">
                          Your microphone is ready for recording patient consultations.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex space-x-4">
                {!isRecording ? (
                  micPermission === 'denied' ? (
                    <Button
                      onClick={requestMicrophonePermission}
                      className="flex-1 bg-orange-600 hover:bg-orange-700"
                      disabled={isUploading}
                    >
                      <Mic className="w-4 h-4 mr-2" />
                      Allow Microphone
                    </Button>
                  ) : (
                    <Button
                      onClick={startRecording}
                      className="flex-1 bg-red-600 hover:bg-red-700"
                      disabled={isUploading}
                    >
                      <Mic className="w-4 h-4 mr-2" />
                      Start Recording
                    </Button>
                  )
                ) : (
                  <Button
                    onClick={stopRecording}
                    className="flex-1 bg-gray-600 hover:bg-gray-700"
                  >
                    <Square className="w-4 h-4 mr-2" />
                    Stop Recording
                  </Button>
                )}
              </div>
              
              {isUploading && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center justify-center space-x-2 text-blue-600 mb-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="font-medium">Uploading audio...</span>
            </div>
                    <p className="text-xs text-blue-500 text-center">
                      Please wait while we process your recording
                    </p>
            </div>
                )}
                
                {/* Manual upload fallback */}
                {!isRecording && !isUploading && audioChunksRef.current.length > 0 && (
                  <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm text-yellow-800 mb-2">
                      Audio recorded but not uploaded automatically
                    </p>
                    <Button
                      onClick={async () => {
                        const audioBlob = new Blob(audioChunksRef.current, { 
                          type: 'audio/webm' 
                        });
                        await uploadAudio(audioBlob);
                      }}
                      className="w-full bg-yellow-600 hover:bg-yellow-700"
                    >
                      Upload Audio Manually
                    </Button>
            </div>
                )}
            </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center py-4">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-green-600" />
            </div>
                  <p className="text-green-600 font-medium">Audio uploaded successfully</p>
                  <p className="text-sm text-gray-600 mt-2">
                    Duration: {currentSession.audio_duration}
              </p>
            </div>
                
                <Button
                  onClick={() => regenerateSOAPNote()}
                  disabled={isGenerating}
                  className="w-full"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Regenerating SOAP Note...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Regenerate SOAP Note
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* SOAP Note Section */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>SOAP Note</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
              >
                <Edit className="w-4 h-4 mr-2" />
                {isEditing ? "Done" : "Edit"}
              </Button>
            </CardTitle>
            <CardDescription>
              AI-generated medical notes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="subjective" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="subjective">Subjective</TabsTrigger>
                <TabsTrigger value="objective">Objective</TabsTrigger>
                <TabsTrigger value="assessment">Assessment</TabsTrigger>
                <TabsTrigger value="plan">Plan</TabsTrigger>
              </TabsList>
              
              <TabsContent value="subjective" className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Subjective</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => regenerateSOAPNote('subjective')}
                    disabled={isGenerating}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Regenerate
            </Button>
                </div>
                <Textarea
                  value={soapNote.subjective}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, subjective: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('subjective', e.target.value);
                    }
                  }}
                  placeholder="Patient's symptoms and concerns..."
                  className="min-h-[120px]"
                  disabled={!isEditing}
                />
              </TabsContent>
              
              <TabsContent value="objective" className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Objective</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => regenerateSOAPNote('objective')}
                    disabled={isGenerating}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Regenerate
            </Button>
                </div>
                <Textarea
                  value={soapNote.objective}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, objective: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('objective', e.target.value);
                    }
                  }}
                  placeholder="Physical examination findings..."
                  className="min-h-[120px]"
                  disabled={!isEditing}
                />
              </TabsContent>
              
              <TabsContent value="assessment" className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Assessment</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => regenerateSOAPNote('assessment')}
                    disabled={isGenerating}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Regenerate
            </Button>
                </div>
                <Textarea
                  value={soapNote.assessment}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, assessment: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('assessment', e.target.value);
                    }
                  }}
                  placeholder="Diagnosis and clinical impression..."
                  className="min-h-[120px]"
                  disabled={!isEditing}
                />
              </TabsContent>
              
              <TabsContent value="plan" className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Plan</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => regenerateSOAPNote('plan')}
                    disabled={isGenerating}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Regenerate
            </Button>
                </div>
                <Textarea
                  value={soapNote.plan}
                  onChange={(e) => {
                    setSoapNote(prev => ({ ...prev, plan: e.target.value }));
                    if (isEditing) {
                      updateSOAPSection('plan', e.target.value);
                    }
                  }}
                  placeholder="Treatment plan and follow-up..."
                  className="min-h-[120px]"
                  disabled={!isEditing}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Email Section */}
      {currentSession.audio_file_path && (
        <Card className="mt-8 shadow-lg">
        <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Mail className="w-5 h-5" />
              <span>Send SOAP Note</span>
            </CardTitle>
            <CardDescription>
              Email the SOAP note to doctor and patient
            </CardDescription>
        </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="doctorEmail">Doctor Email</Label>
                <Input
                  id="doctorEmail"
                  type="email"
                  placeholder="doctor@example.com"
                  value={doctorEmail}
                  onChange={(e) => setDoctorEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="patientEmail">Patient Email (for summary)</Label>
                <Input
                  id="patientEmail"
                  type="email"
                  placeholder="patient@example.com"
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                />
              </div>
            </div>
            <Button
              onClick={sendEmails}
              disabled={isSendingEmail || (!doctorEmail.trim() && !patientEmail.trim())}
              className="w-full"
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
      )}
    </div>
    </div>
  );
};

export default SessionPage; 
 