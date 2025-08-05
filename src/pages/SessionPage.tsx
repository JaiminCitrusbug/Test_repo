import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient, Session } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Mic,
  Square,
  ArrowLeft,
  FileText,
  Mail,
  Edit,
  Check,
  Loader2,
  RefreshCw
} from "lucide-react";

interface SOAPNoteData {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

const SessionPage = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [session, setSession] = useState<Session | null>(null);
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
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (sessionId) {
      loadSession();
    }
  }, [sessionId]);

  useEffect(() => {
    if (session?.soap_note) {
      setSoapNote({
        subjective: session.soap_note.subjective || "",
        objective: session.soap_note.objective || "",
        assessment: session.soap_note.assessment || "",
        plan: session.soap_note.plan || ""
      });
    }
  }, [session]);

  const loadSession = async () => {
    if (!sessionId) return;
    
    try {
      setIsLoading(true);
      const response = await apiClient.getSession(sessionId);
      if (response.status) {
        setSession(response.data);
      }
    } catch (error: any) {
      console.error('Failed to load session:', error);
      toast({
        title: "Failed to load session",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
      navigate("/sessions");
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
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
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      toast({
        title: "Recording stopped",
        description: "Processing audio...",
      });
    }
  };

  const uploadAudio = async (audioBlob: Blob) => {
    if (!sessionId) return;
    
    try {
      setIsUploading(true);
      const audioFile = new File([audioBlob], 'recording.wav', { type: 'audio/wav' });
      const response = await apiClient.uploadAudio(sessionId, audioFile);
      
      if (response.status) {
        setSession(response.data);
        toast({
          title: "Audio uploaded",
          description: "Transcription and SOAP note generation in progress...",
        });
        
        // Load updated session data
        await loadSession();
      }
    } catch (error: any) {
      console.error('Failed to upload audio:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Please try again later",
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Session not found</p>
          <Button onClick={() => navigate("/sessions")} className="mt-4">
            Back to Sessions
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                onClick={() => navigate("/sessions")}
                className="flex items-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Button>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  Session: {session.patient_name}
                </h1>
                <p className="text-sm text-gray-600">
                  {new Date(session.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {session.audio_duration && (
                <span className="text-sm text-gray-600">
                  Duration: {session.audio_duration}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
              {!session.audio_file_path ? (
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
                      </div>
                    )}
                  </div>
                  
                  <div className="flex space-x-4">
                    {!isRecording ? (
                      <Button
                        onClick={startRecording}
                        className="flex-1 bg-red-600 hover:bg-red-700"
                        disabled={isUploading}
                      >
                        <Mic className="w-4 h-4 mr-2" />
                        Start Recording
                      </Button>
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
                    <div className="flex items-center justify-center space-x-2 text-blue-600">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing audio...</span>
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
                      Duration: {session.audio_duration}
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
        {session.audio_file_path && (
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
                    placeholder="doctor@hospital.com"
                    value={doctorEmail}
                    onChange={(e) => setDoctorEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="patientEmail">Patient Email</Label>
                  <Input
                    id="patientEmail"
                    type="email"
                    placeholder="patient@email.com"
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
 