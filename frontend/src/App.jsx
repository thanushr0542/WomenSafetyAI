import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import AuthGuard from './components/AuthGuard';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import SOS from './pages/SOS';
import MapView from './pages/MapView';
import AIChat from './pages/AIChat';
import TrustedContacts from './pages/TrustedContacts';
import IncidentReports from './pages/IncidentReports';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import AdminZones from './pages/AdminZones';
import AdminUsers from './pages/AdminUsers';
import PoliceDashboard from './pages/PoliceDashboard';
import TCDashboard from './pages/TCDashboard';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Protected Routes Layout */}
      <Route
        path="/*"
        element={
          <div className="min-h-screen bg-bg-primary flex flex-col">
            <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
            <div className="flex-1 flex relative">
              <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
              
              <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-x-hidden">
                <Routes>
                  {/* User Routes (role: user) */}
                  <Route
                    path="dashboard"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <Dashboard />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="sos"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <SOS />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="map"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <MapView />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="chat"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <AIChat />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="contacts"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <TrustedContacts />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="reports"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <IncidentReports />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="profile"
                    element={
                      <AuthGuard allowedRoles={['user']}>
                        <Profile />
                      </AuthGuard>
                    }
                  />

                  {/* Admin Routes (role: admin) */}
                  <Route
                    path="admin"
                    element={
                      <AuthGuard allowedRoles={['admin']}>
                        <AdminDashboard />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="admin/zones"
                    element={
                      <AuthGuard allowedRoles={['admin']}>
                        <AdminZones />
                      </AuthGuard>
                    }
                  />
                  <Route
                    path="admin/users"
                    element={
                      <AuthGuard allowedRoles={['admin']}>
                        <AdminUsers />
                      </AuthGuard>
                    }
                  />

                  {/* Police Routes (role: police) */}
                  <Route
                    path="police"
                    element={
                      <AuthGuard allowedRoles={['police']}>
                        <PoliceDashboard />
                      </AuthGuard>
                    }
                  />

                  {/* Trusted Contact Tracker */}
                  <Route
                    path="tc-dashboard"
                    element={
                      <AuthGuard allowedRoles={['trusted_contact']}>
                        <TCDashboard />
                      </AuthGuard>
                    }
                  />

                  {/* Fallbacks */}
                  <Route path="" element={<Navigate to="dashboard" replace />} />
                  <Route path="*" element={<Navigate to="dashboard" replace />} />
                </Routes>
              </main>
            </div>
          </div>
        }
      />
    </Routes>
  );
}
