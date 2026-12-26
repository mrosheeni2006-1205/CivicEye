import React, { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/dashboard/Sidebar';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { ComplaintDetailsModal } from '../components/common/ComplaintDetailsModal';
import { useComplaints } from '../context/ComplaintsContext';
import { useAuth } from '../context/AuthContext';

export const DashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminSidebarCollapsed, setAdminSidebarCollapsed] = useState(false);
  const { selectedComplaint, setSelectedComplaint } = useComplaints();
  const { isAuthenticated, isAdmin, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (isAdmin && location.pathname === '/dashboard') return <Navigate to="/admin" replace />;
  const isAdminRoute = isAdmin && location.pathname.startsWith('/admin');

  const getPageTitle = (path) => {
    switch (path) {
      case '/dashboard':
        return 'Citizen Dashboard';
      case '/report':
        return 'Report an Issue';
      case '/my-complaints':
        return 'My Submitted Complaints';
      case '/explore':
        return 'Explore Civic Issues';
      case '/profile':
        return 'Citizen Profile & Preferences';
      case '/admin':
        return 'Admin Dashboard';
      case '/admin/complaints':
        return 'Complaints';
      case '/admin/departments':
        return 'Department Management';
      case '/admin/verification':
        return 'AI Verification';
      case '/admin/analytics':
        return 'Analytics';
      case '/admin/duplicates':
        return 'Duplicate Complaint Review';
      default:
        return 'CivicEye Portal';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        isDesktopCollapsed={isAdminRoute && adminSidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${isAdminRoute && adminSidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'}`}>
        <DashboardHeader
          title={getPageTitle(location.pathname)}
          onOpenSidebar={() => {
            if (isAdminRoute && window.matchMedia('(min-width: 1024px)').matches) {
              setAdminSidebarCollapsed((collapsed) => !collapsed);
            } else {
              setSidebarOpen(true);
            }
          }}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Shared Detail Modal */}
      <ComplaintDetailsModal
        isOpen={Boolean(selectedComplaint)}
        complaint={selectedComplaint}
        onClose={() => setSelectedComplaint(null)}
      />
    </div>
  );
};
