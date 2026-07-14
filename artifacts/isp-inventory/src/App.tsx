import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Products from "@/pages/products";
import Vendors from "@/pages/vendors";
import Clients from "@/pages/clients";
import ClientDetail from "@/pages/client-detail";
import Employees from "@/pages/employees";
import Assignments from "@/pages/assignments";
import PaymentsPage from "@/pages/payments";
import AgentsPage from "@/pages/agents";
import SearchPage from "@/pages/search";
import Categories from "@/pages/categories";
import SettingsGeneral from "@/pages/settings-general";
import SettingsLocations from "@/pages/settings-locations";
import SettingsProfile from "@/pages/settings-profile";
import SettingsPackages from "@/pages/settings-packages";
import ReportsPage from "@/pages/reports";
import RolesPage from "@/pages/roles";
import CashCollectionAdmin from "@/pages/cash-collection-admin";
import CashCollectionField from "@/pages/cash-collection-field";
import BillsPage from "@/pages/bills";
import ReturnsPage from "@/pages/returns";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

function ProtectedRoute({ component: Component, module }: { component: React.ComponentType; module?: string }) {
  const { user, isLoading, can } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  // A module the current user cannot view should be blocked entirely, not
  // just hidden from the nav — someone could otherwise navigate to it directly.
  if (module && !can(module, "view")) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center py-24 text-center gap-2">
          <h1 className="text-xl font-semibold">Access restricted</h1>
          <p className="text-muted-foreground text-sm max-w-sm">
            You don't have permission to view this page. Contact your administrator if you believe this is a mistake.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={() => <Redirect to="/dashboard" />} />
      <Route path="/login" component={Login} />
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} module="dashboard" />} />
      <Route path="/products" component={() => <ProtectedRoute component={Products} module="inventory" />} />
      <Route path="/vendors" component={() => <ProtectedRoute component={Vendors} module="vendors" />} />
      <Route path="/clients/:id" component={() => <ProtectedRoute component={ClientDetail} module="clients" />} />
      <Route path="/clients" component={() => <ProtectedRoute component={Clients} module="clients" />} />
      <Route path="/employees" component={() => <ProtectedRoute component={Employees} module="team" />} />
      <Route path="/assignments" component={() => <ProtectedRoute component={Assignments} module="assignments" />} />
      <Route path="/payments" component={() => <ProtectedRoute component={PaymentsPage} module="payments" />} />
      <Route path="/agents" component={() => <ProtectedRoute component={AgentsPage} module="agents" />} />
      <Route path="/categories" component={() => <ProtectedRoute component={Categories} module="categories" />} />
      <Route path="/search" component={() => <ProtectedRoute component={SearchPage} />} />
      <Route path="/reports" component={() => <ProtectedRoute component={ReportsPage} module="reports" />} />
      <Route path="/settings/general" component={() => <ProtectedRoute component={SettingsGeneral} module="general" />} />
      <Route path="/settings/locations" component={() => <ProtectedRoute component={SettingsLocations} module="general" />} />
      <Route path="/settings/profile" component={() => <ProtectedRoute component={SettingsProfile} />} />
      <Route path="/settings/roles" component={() => <ProtectedRoute component={RolesPage} module="roles" />} />
      <Route path="/settings/packages" component={() => <ProtectedRoute component={SettingsPackages} module="general" />} />
      <Route path="/cash-collection" component={() => <ProtectedRoute component={CashCollectionAdmin} module="clients" />} />
      <Route path="/cash-collection/field" component={() => <ProtectedRoute component={CashCollectionField} module="clients" />} />
      <Route path="/bills" component={() => <ProtectedRoute component={BillsPage} module="payments" />} />
      <Route path="/returns" component={() => <ProtectedRoute component={ReturnsPage} module="assignments" />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
