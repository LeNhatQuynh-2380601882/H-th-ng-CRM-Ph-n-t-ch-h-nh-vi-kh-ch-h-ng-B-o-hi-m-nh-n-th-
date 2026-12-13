import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import PublicLeadFormPage from './pages/PublicLeadFormPage';
import DashboardPage from './pages/DashboardPage';
import LeadsPage from './pages/LeadsPage';
import CustomersPage from './pages/CustomersPage';
import Customer360Page from './pages/Customer360Page';
import PipelinePage from './pages/PipelinePage';
import ContractsPage from './pages/ContractsPage';
import AppointmentsPage from './pages/AppointmentsPage';
import TicketsPage from './pages/TicketsPage';
import CatalogPage from './pages/CatalogPage';

function ProtectedRoute({ children, managerOnly = false }) {
  const { user, loading, isManager } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Đang tải phiên làm việc...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (managerOnly && !isManager) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/lead-form" element={<PublicLeadFormPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:id" element={<Customer360Page />} />
            <Route path="pipeline" element={<PipelinePage />} />
            <Route path="contracts" element={<ContractsPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="tickets" element={<TicketsPage />} />
            <Route
              path="catalog"
              element={
                <ProtectedRoute managerOnly>
                  <CatalogPage />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
