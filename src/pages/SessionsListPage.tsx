import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "@/stores/appStore";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import ModernLayout from "@/components/layout/ModernLayout";
import { Input } from "@/components/ui/input";
import {
  User,
  Calendar,
  Clock,
  Plus,
  FileText,
  Loader2,
  Search,
  Filter,
  Eye,
  Play
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const SessionsListPage = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState("all");
  
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    sessions,
    sessionsLoading,
    setSessions,
    setSessionsLoading,
    setSessionsError,
  } = useAppStore();



  useEffect(() => {
    loadSessions();
  }, [currentPage]);

  const loadSessions = async () => {
    try {
      setSessionsLoading(true);
      setSessionsError(null);

      const response = await apiClient.listSessions(currentPage, 10);
      if (response.status) {
        setSessions(response.data);
        setTotalPages(Math.ceil(response.total_count / 10));
      }
    } catch (error: any) {
      console.error('Failed to load sessions:', error);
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

  const handleNewSession = () => {
    navigate("/dashboard"); // Navigate to dashboard to start a new session
  };

  const filteredSessions = sessions.filter(session => {
        const patientName = session.patient?.name || session.patient_name || 'Unknown Patient';
    const matchesSearch = patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      formatDate(session.created_at).includes(searchTerm);
    const matchesStatus = filterStatus === "all" || session.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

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

  return (
    <ModernLayout title="Patient Sessions" showSearch={false}>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Patient Sessions</h1>
            <p className="text-gray-600">Manage and view all patient consultation sessions</p>
          </div>
          <Button 
            onClick={handleNewSession} 
            className="bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600 text-white font-medium px-6 py-3"
          >
            <Plus className="mr-2 h-5 w-5" /> New Session
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              type="text"
              placeholder="Search by patient name or date..."
              className="pl-10 pr-4 py-3 border-gray-200 focus:border-orange-400 focus:ring-orange-400"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-3 border border-gray-200 rounded-lg focus:border-orange-400 focus:ring-orange-400 bg-white"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
            <Button variant="outline" className="border-gray-200 hover:bg-orange-50">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
          </div>
        </div>
      </div>

      {/* Sessions Grid */}
      {sessionsLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          <span className="ml-2 text-gray-600">Loading sessions...</span>
        </div>
      ) : filteredSessions.length === 0 ? (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-12 text-center">
            <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No sessions found</h3>
            <p className="text-gray-500 mb-6">
              {searchTerm || filterStatus !== "all" 
                ? "Try adjusting your search terms or filters" 
                : "Start your first recording session"
              }
            </p>
            {!searchTerm && filterStatus === "all" && (
              <Button onClick={handleNewSession} className="bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600">
                <Plus className="w-4 h-4 mr-2" />
                Create First Session
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSessions.map((session) => (
            <Card key={session.id} className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 cursor-pointer group">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-orange-400 to-orange-500 rounded-full flex items-center justify-center">
                      <User className="w-6 h-6 text-white" />
                    </div>
                <div>
                      <CardTitle className="text-lg text-gray-900 group-hover:text-orange-500 transition-colors">
                        {session.patient?.name || session.patient_name || 'Unknown Patient'}
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-500">
                        {user?.name || 'Doctor'}
                  </CardDescription>
                </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusDisplay(session.status).color}`}>
                      {getStatusDisplay(session.status).text}
                </span>
              </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-3">
                  <div className="flex items-center text-sm text-gray-500">
                    <Calendar className="w-4 h-4 mr-2" />
                    {formatDate(session.created_at)}
                  </div>
                  {session.audio_duration && (
                    <div className="flex items-center text-sm text-gray-500">
                      <Clock className="w-4 h-4 mr-2" />
                      {session.audio_duration}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/sessions/${session.id}`)}
                      className="border-orange-200 text-orange-500 hover:bg-orange-50"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View Details
                    </Button>
                    {session.status === 'active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/sessions/${session.id}`)}
                        className="border-orange-200 text-orange-500 hover:bg-orange-50"
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Continue
                    </Button>
                  )}
                  </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      )}

      {/* Pagination */}
      {!sessionsLoading && sessions.length > 0 && totalPages > 1 && (
        <div className="mt-8 flex justify-center">
          <div className="flex items-center space-x-2 bg-white rounded-lg shadow-lg px-4 py-2">
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="border-orange-200 text-orange-500 hover:bg-orange-50"
            >
              Previous
            </Button>
            <span className="px-4 text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="border-orange-200 text-orange-500 hover:bg-orange-50"
            >
              Next
            </Button>
          </div>
    </div>
      )}
    </ModernLayout>
  );
};

export default SessionsListPage; 
 