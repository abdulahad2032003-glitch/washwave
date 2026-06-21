import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import LoginPage from "@/pages/LoginPage";
import ScanPage from "@/pages/ScanPage";
import CustomerDetailPage from "@/pages/CustomerDetailPage";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminCustomers from "@/pages/admin/AdminCustomers";
import AdminPassBuilder from "@/pages/admin/AdminPassBuilder";
import AdminServicePackages from "@/pages/admin/AdminServicePackages";
import AdminRedemptions from "@/pages/admin/AdminRedemptions";
import AdminAuditLog from "@/pages/admin/AdminAuditLog";
import AdminReports from "@/pages/admin/AdminReports";
import AdminStaff from "@/pages/admin/AdminStaff";
import NotFound from "@/pages/not-found";
import AppShell from "@/components/AppShell";

function AppRoutes() {
  const { staff } = useAuth();
  if (!staff) return <LoginPage />;
  return (
    <AppShell>
      <Switch>
        <Route path="/" component={ScanPage} />
        <Route path="/customer/:id" component={CustomerDetailPage} />
        <Route path="/admin" component={AdminDashboard} />
        <Route path="/admin/customers" component={AdminCustomers} />
        <Route path="/admin/pass-builder" component={AdminPassBuilder} />
        <Route path="/admin/service-packages" component={AdminServicePackages} />
        <Route path="/admin/redemptions" component={AdminRedemptions} />
        <Route path="/admin/audit" component={AdminAuditLog} />
        <Route path="/admin/reports" component={AdminReports} />
        <Route path="/admin/staff" component={AdminStaff} />
        <Route component={NotFound} />
      </Switch>
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Router hook={useHashLocation}>
            <AppRoutes />
          </Router>
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
