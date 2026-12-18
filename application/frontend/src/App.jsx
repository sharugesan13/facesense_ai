import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "./pages/AuthPages";
import {
  ActivitySuggestionsPage,
  ClassroomInsightsPage,
  CreateLecturePage,
  LecturerDashboardPage,
  LecturerLiveClassroomPage,
  LecturerNotificationsPage,
  LecturerSettingsPage,
  MyLecturesLecturerPage,
  StudentManagementPage,
} from "./pages/LecturerPages";
import {
  DeviceTestingPage,
  JoinLecturePage,
  StudentAttendancePage,
  StudentDashboardPage,
  StudentLecturesListPage,
  StudentSettingsPage,
} from "./pages/StudentPages";

function ProtectedRoute({ allowedRole, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#1E1E24] flex items-center justify-center text-sm font-bold">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === "lecturer" ? "/lecturer/dashboard" : "/student/dashboard"}
        replace
      />
    );
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Lecturer Routes */}
          <Route
            path="/lecturer/dashboard"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <LecturerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/create"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <CreateLecturePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/lectures"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <MyLecturesLecturerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/live"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <LecturerLiveClassroomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/live/:lectureId"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <LecturerLiveClassroomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/insights"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <ClassroomInsightsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/insights/:lectureId"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <ClassroomInsightsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/suggestions"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <ActivitySuggestionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/students"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <StudentManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/notifications"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <LecturerNotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/settings"
            element={
              <ProtectedRoute allowedRole="lecturer">
                <LecturerSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lecturer/*"
            element={<Navigate to="/lecturer/dashboard" replace />}
          />

          {/* Student Routes */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRole="student">
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/timetable"
            element={<Navigate to="/student/lectures" replace />}
          />
          <Route
            path="/student/lectures"
            element={
              <ProtectedRoute allowedRole="student">
                <StudentLecturesListPage title="My Lectures" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/devices"
            element={
              <ProtectedRoute allowedRole="student">
                <DeviceTestingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/join"
            element={
              <ProtectedRoute allowedRole="student">
                <JoinLecturePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/live"
            element={<Navigate to="/student/join" replace />}
          />
          <Route
            path="/student/announcements"
            element={<Navigate to="/student/join" replace />}
          />
          <Route
            path="/student/attendance"
            element={
              <ProtectedRoute allowedRole="student">
                <StudentAttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/settings"
            element={
              <ProtectedRoute allowedRole="student">
                <StudentSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/*"
            element={<Navigate to="/student/dashboard" replace />}
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}