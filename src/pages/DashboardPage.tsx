import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAppStore } from "@/stores/appStore";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  User,
  Calendar,
  Clock,
  Play,
  Plus,
  FileText,
  Loader2,
  LogOut
} from "lucide-react";

const DashboardPage = () => {
  const [patientName, setPatientName] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [sessionTitle, setSessionTitle] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const { user, isAuthenticated } = useAuth(); // Destructured user and isAuthenticated
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    sessions,
    sessionsLoading,
    setSessions,
    setSessionsLoading,
    setSessionsError,
    addSession,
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
    console.log('DashboardPage: Component mounted');
    console.log('DashboardPage: User:', user);
    console.log('DashboardPage: Is authenticated:', isAuthenticated);
    console.log('DashboardPage: Loading sessions...');
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      console.log('DashboardPage: Starting to load sessions');
      setSessionsLoading(true);
      setSessionsError(null);
      
      const response = await apiClient.listSessions(1, 10);
      console.log('DashboardPage: API response:', response);
      if (response.status) {
        setSessions(response.data);
        console.log('DashboardPage: Sessions loaded:', response.data);
      }
    } catch (error: any) {
      console.error('DashboardPage: Failed to load sessions:', error);
      setSessionsError(error.message || "Failed to load sessions");
      toast({
        title: "Failed to load sessions",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleStartSession = async () => {
    if (!patientName.trim()) {
      toast({
        title: "Patient name required",
        description: "Please enter a patient name before starting session.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await apiClient.startSession({
        patient_name: patientName,
        patient_email: patientEmail || undefined,
        session_title: sessionTitle || undefined,
      });

      if (response.status && response.data) {
        // Add to store
        addSession(response.data);
        
        toast({
          title: "Session started",
          description: `Session created for ${patientName}`,
        });
        
        // Clear form
        setPatientName("");
        setPatientEmail("");
        setSessionTitle("");
        
        // Navigate to session page
        navigate(`/sessions/${response.data.id}`);
      }
    } catch (error: any) {
      console.error('Failed to start session:', error);
      toast({
        title: "Failed to start session",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewSession = (sessionId: string) => {
    navigate(`/sessions/${sessionId}`);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'archived':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Simple Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <FileText className="w-8 h-8 text-blue-600" />
              <h1 className="text-xl font-semibold text-gray-900">
                Medical SOAP Notes - Dashboard
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                Welcome, {user?.name || 'Doctor'}
              </span>
              <Button
                variant="outline"
                onClick={() => navigate("/sessions")}
                className="flex items-center space-x-2"
              >
                <FileText className="w-4 h-4" />
                <span>View Sessions</span>
              </Button>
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

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Dashboard</h2>
          <p className="text-gray-600">Manage your patient sessions and consultations</p>
      </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* New Session Card - Always visible on the left */}
          <div className="lg:col-span-1">
            <Card className="shadow-lg sticky top-8">
          <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Plus className="w-5 h-5 text-blue-600" />
                  <span>New Patient Session</span>
                </CardTitle>
            <CardDescription>
                  Start a new patient consultation session
            </CardDescription>
          </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="patientName">Patient Name *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <Input
                      id="patientName"
                      placeholder="Enter patient's full name"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      className="pl-10"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="patientEmail">Patient Email (Optional)</Label>
                  <Input
                    id="patientEmail"
                    type="email"
                    placeholder="patient@email.com"
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sessionTitle">Session Title (Optional)</Label>
                  <Input
                    id="sessionTitle"
                    placeholder="e.g., Annual Checkup"
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <Button
                  onClick={handleStartSession}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  disabled={isLoading || !patientName.trim()}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Session...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 mr-2" />
                      Start New Session
                    </>
                  )}
            </Button>
          </CardContent>
        </Card>
      </div>

          {/* Sessions List - Always visible on the right */}
          <div className="lg:col-span-2">
            <Card className="shadow-lg">
          <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="w-5 h-5 text-green-600" />
                  <span>Patient Sessions</span>
                </CardTitle>
            <CardDescription>
                  View and manage your patient sessions
            </CardDescription>
          </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                    <span className="ml-2 text-gray-600">Loading sessions...</span>
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p>No sessions yet. Start your first recording!</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Use the form on the left to create your first session
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-center justify-between p-4 border rounded-md shadow-sm hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => handleViewSession(session.id)}
                      >
                        <div className="flex items-center space-x-4">
                          <User className="h-5 w-5 text-gray-600" />
                          <div>
                            <p className="font-medium text-gray-900">{session.patient_name}</p>
                            <div className="flex items-center text-sm text-gray-500">
                              <Calendar className="h-4 w-4 mr-1" /> {formatDate(session.created_at)}
                              {session.audio_duration && (
                                <Clock className="h-4 w-4 ml-3 mr-1" />
                              )} {session.audio_duration}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(session.status)}`}>
                            {session.status}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleViewSession(session.id);
                            }}
                          >
                            <Play className="w-4 h-4 mr-1" />
                            View
              </Button>
            </div>
                      </div>
                    ))}
                  </div>
                )}
          </CardContent>
        </Card>
      </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardPage; 
 