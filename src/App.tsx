import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from '@/app/providers/AppProvider';
import { I18nProvider } from '@/app/providers/I18nProvider';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PortalLayout } from '@/components/layout/PortalLayout';

// Public & Auth
import { LandingPage } from '@/features/landing/LandingPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { InvitePage } from '@/features/auth/InvitePage';

// Admin pages
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { CustomersPage } from '@/features/customers/CustomersPage';
import { CustomerDetailPage } from '@/features/customers/CustomerDetailPage';
import { ProductsPage } from '@/features/products/ProductsPage';
import { SubscriptionsPage } from '@/features/subscriptions/SubscriptionsPage';
import { DeliveriesPage } from '@/features/deliveries/DeliveriesPage';
import { CalendarPage } from '@/features/deliveries/CalendarPage';
import { RequestsPage } from '@/features/requests/RequestsPage';
import { BillingPage } from '@/features/billing/BillingPage';
import { InvoiceDetailPage } from '@/features/billing/InvoiceDetailPage';
import { PaymentsPage } from '@/features/payments/PaymentsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

// Customer Portal pages
import { PortalHomePage } from '@/features/customer-portal/PortalHomePage';
import { PortalSubscriptionPage } from '@/features/customer-portal/PortalSubscriptionPage';
import { PortalDeliveriesPage } from '@/features/customer-portal/PortalDeliveriesPage';
import { PortalRequestsPage } from '@/features/customer-portal/PortalRequestsPage';
import { PortalBillsPage } from '@/features/customer-portal/PortalBillsPage';
import { PortalPaymentsPage } from '@/features/customer-portal/PortalPaymentsPage';
import { PortalNotificationsPage } from '@/features/customer-portal/PortalNotificationsPage';
import { PortalProfilePage } from '@/features/customer-portal/PortalProfilePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

const RequireRole: React.FC<{ role: 'admin' | 'customer'; children: React.ReactNode }> = ({
  role,
  children,
}) => {
  const { currentUser, authLoading } = useApp();
  if (authLoading) {
    return (
      <div className="min-h-screen bg-surface-canvas flex items-center justify-center text-[13.5px] text-ink-secondary">
        Loading DoodhTrack...
      </div>
    );
  }
  if (!currentUser) return <Navigate to="/login" replace />;
  if (role === 'admin' && currentUser.role === 'customer') {
    return <Navigate to="/portal/home" replace />;
  }
  if (role === 'customer' && currentUser.role !== 'customer') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <>{children}</>;
};

const RootLandingOrApp: React.FC = () => {
  const { currentUser, authLoading } = useApp();
  if (authLoading) {
    return (
      <div className="min-h-screen bg-surface-canvas flex items-center justify-center text-[15px] font-medium text-ink-secondary">
        Loading DoodhTrack...
      </div>
    );
  }
  if (!currentUser) return <LandingPage />;
  return (
    <Navigate
      to={currentUser.role === 'customer' ? '/portal/home' : '/admin/dashboard'}
      replace
    />
  );
};

export const App: React.FC = () => (
  <I18nProvider>
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootLandingOrApp />} />
            <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/invite/:token" element={<InvitePage />} />

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <RequireRole role="admin">
                <AdminLayout />
              </RequireRole>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:id" element={<CustomerDetailPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="deliveries" element={<DeliveriesPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="billing/:invoiceId" element={<InvoiceDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Customer Portal routes */}
          <Route
            path="/portal"
            element={
              <RequireRole role="customer">
                <PortalLayout />
              </RequireRole>
            }
          >
            <Route index element={<Navigate to="/portal/home" replace />} />
            <Route path="home" element={<PortalHomePage />} />
            <Route path="subscription" element={<PortalSubscriptionPage />} />
            <Route path="deliveries" element={<PortalDeliveriesPage />} />
            <Route path="requests" element={<PortalRequestsPage />} />
            <Route path="bills" element={<PortalBillsPage />} />
            <Route path="bills/:invoiceId" element={<InvoiceDetailPage portalMode />} />
            <Route path="payments" element={<PortalPaymentsPage />} />
            <Route path="notifications" element={<PortalNotificationsPage />} />
            <Route path="profile" element={<PortalProfilePage />} />
          </Route>

            <Route path="*" element={<RootLandingOrApp />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </QueryClientProvider>
  </I18nProvider>
);

export default App;
