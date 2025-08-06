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
import ModernLayout from "@/components/layout/ModernLayout";
import {
  User,
  Calendar,
  Clock,
  Play,
  Plus,
  FileText,
  Loader2,
  TrendingUp,
  Activity,
} from "lucide-react";

const DashboardPage = () => {
  const [patientName, setPatientName] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [sessionTitle, setSessionTitle] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const { user, isAuthenticated } = useAuth();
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
        addSession(response.data);

        toast({
          title: "Session started",
          description: `Session created for ${patientName}`,
        });

        setPatientName("");
        setPatientEmail("");
        setSessionTitle("");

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

  // Mock data for statistics
  const stats = [
    {
      title: "Total Sessions",
      value: sessions.length.toString(),
      icon: FileText,
      color: "bg-orange-400",
      bgColor: "bg-orange-50",
      textColor: "text-orange-500"
    },
    {
      title: "Active Sessions",
      value: sessions.filter(s => s.status === 'active').length.toString(),
      icon: Activity,
      color: "bg-orange-400",
      bgColor: "bg-orange-50",
      textColor: "text-orange-500"
    },
    {
      title: "Completed Sessions",
      value: sessions.filter(s => s.status === 'completed').length.toString(),
      icon: Calendar,
      color: "bg-orange-400",
      bgColor: "bg-orange-50",
      textColor: "text-orange-500"
    },
    {
      title: "This Month",
      value: sessions.filter(s => s.created_at >= new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString() && s.created_at <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString()).length.toString(),
      icon: TrendingUp,
      color: "bg-orange-400",
      bgColor: "bg-orange-50",
      textColor: "text-orange-500"
    }
  ];

  return (
    <ModernLayout title="Dashboard">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="border-0 shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-1">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                    <Icon className={`w-6 h-6 ${stat.textColor}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* New Session Card */}
        <div className="lg:col-span-1">
          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow duration-300">
            <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
              <CardTitle className="flex items-center space-x-2">
                <Plus className="w-5 h-5" />
                <span>New Patient Session</span>
              </CardTitle>
              <CardDescription className="text-orange-100">
                Start a new patient consultation session
            </CardDescription>
          </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="patientName" className="text-gray-700 font-medium">Patient Name *</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="patientName"
                    placeholder="Enter patient's full name"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="pl-10 border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="patientEmail" className="text-gray-700 font-medium">Patient Email (Optional)</Label>
                <Input
                  id="patientEmail"
                  type="email"
                  placeholder="patient@email.com"
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                  className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sessionTitle" className="text-gray-700 font-medium">Session Title (Optional)</Label>
                <Input
                  id="sessionTitle"
                  placeholder="e.g., Annual Checkup"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="border-gray-200 focus:border-orange-400 focus:ring-orange-400"
                  disabled={isLoading}
                />
              </div>

              <Button
                onClick={handleStartSession}
                className="w-full bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600 text-white font-medium py-3"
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

        {/* Sessions List */}
        <div className="lg:col-span-2">
          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-orange-400 to-orange-500 text-white">
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Recent Patient Sessions</span>
              </CardTitle>
              <CardDescription className="text-orange-100">
                View and manage your patient sessions
            </CardDescription>
          </CardHeader>
            <CardContent className="p-6">
              {sessionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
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
                  {sessions.slice(0, 5).map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between p-4 border border-gray-100 rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer bg-white"
                      onClick={() => handleViewSession(session.id)}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 bg-gradient-to-r from-orange-400 to-orange-500 rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-white" />
                        </div>
                                                            <div>
                                      <p className="font-medium text-gray-900">
                                        {session.patient?.name || session.patient_name || 'Unknown Patient'}
                                      </p>
                                      <div className="flex items-center text-sm text-gray-500">
                            <Calendar className="h-4 w-4 mr-1" /> {formatDate(session.created_at)}
                            {session.audio_duration && (
                              <>
                                <Clock className="h-4 w-4 ml-3 mr-1" />
                                {session.audio_duration}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusDisplay(session.status).color}`}>
                          {getStatusDisplay(session.status).text}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleViewSession(session.id);
                          }}
                          className="border-orange-200 text-orange-500 hover:bg-orange-50"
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
    </ModernLayout>
  );
};

export default DashboardPage; 
 