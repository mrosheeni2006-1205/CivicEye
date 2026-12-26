import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { ComplaintsProvider } from './context/ComplaintsContext';

// Layouts
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { ExploreIssuesPage } from './pages/ExploreIssuesPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { useAuth } from './context/AuthContext';
import { AdminDuplicateReviewsPage } from './pages/AdminDuplicateReviewsPage';

const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, authLoading } = useAuth();
  if (authLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
};
export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ComplaintsProvider>
            <Routes>
              {/* Public Website Flow */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>

              {/* Citizen Portal & Interactive Dashboard Flow */}
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/report" element={<ReportIssuePage />} />
                <Route path="/my-complaints" element={<MyComplaintsPage />} />
                <Route path="/explore" element={<ExploreIssuesPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage section="dashboard" />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/complaints"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage section="complaints" />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/departments"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage section="departments" />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/verification"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage section="verification" />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage section="analytics" />
                    </AdminRoute>
                  }
                />
                <Route path="/admin/duplicates" element={<AdminDuplicateReviewsPage />} />
              </Route>

              {/* Fallback route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ComplaintsProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;

