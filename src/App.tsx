// Architecture: top-level application router and global state provider hierarchy
/**
 * StudyHub Application Root Component
 * Handles client routing, authentication boundaries, and global UI providers.
 */
// Root application router and global context providers
import { Suspense } from "react";
import { lazyWithRetry } from "./lib/lazyWithRetry";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { navItems } from "./nav-items";
import { ThemeProvider } from "./providers/ThemeProvider";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { SidebarProvider } from "./contexts/SidebarContext";
import CookieConsent from "./components/CookieConsent";
import CustomCursor from "./components/CustomCursor";
import WhatsAppButton from "./components/WhatsAppButton";
import AIAssistant from "./components/ai-assistant/AIAssistant";
import ScrollToTop from "./components/ScrollToTop";
import PageLoader from "./components/PageLoader";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import BannedScreen from "./components/BannedScreen";
import PendingApprovalScreen from "./components/PendingApprovalScreen";
import SecurityShield from "./components/SecurityShield";

const Auth = lazyWithRetry(() => import("./pages/Auth"));
const Index = lazyWithRetry(() => import("./pages/Index"));
const About = lazyWithRetry(() => import("./pages/About"));
const TermsOfService = lazyWithRetry(() => import("./pages/TermsOfService"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy"));
const ScholarshipDeepLink = lazyWithRetry(() => import("./pages/ScholarshipDeepLink"));
const OpportunityDeepLink = lazyWithRetry(() => import("./pages/OpportunityDeepLink"));
const Maintenance = lazyWithRetry(() => import("./pages/Maintenance"));

// Configure 5-minute caching to eliminate duplicate Supabase calls
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false, // Don't re-query on tab focus switch
      retry: 1,
    },
  },
});

const IS_MAINTENANCE_MODE = false; // during maintenance make it true

const AppContent = () => {
  const { user, isBanned, approvalStatus, refreshApprovalStatus, signOut } = useAuth();
  const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  const showMaintenance = IS_MAINTENANCE_MODE && !isLocalhost;

  if (isBanned) {
    return <BannedScreen userEmail={user?.email} onSignOut={signOut} />;
  }

  return (
    <SidebarProvider>
      <TooltipProvider>
        <Toaster />
        <SecurityShield />
        {showMaintenance ? (
                <Suspense fallback={<PageLoader />}>
                  <Maintenance />
                </Suspense>
              ) : (
                <BrowserRouter>
                  <ScrollToTop />
                  <CustomCursor />
                  <RouteErrorBoundary>
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                        {/* Standalone routes */}
                        <Route path="/auth" element={<Auth />} />
                        <Route path="/pending-approval" element={
                          <PendingApprovalScreen
                            userEmail={user?.email}
                            onRefresh={refreshApprovalStatus}
                            onSignOut={signOut}
                          />
                        } />
                        <Route path="/terms" element={<TermsOfService />} />
                        <Route path="/privacy" element={<PrivacyPolicy />} />

                        {/* Main Layout routes */}
                        <Route element={<AppLayout />}>
                          {/* Public Routes accessible within Layout */}
                          <Route path="/" element={<Index />} />
                          <Route path="/about" element={<About />} />
                          <Route path="/terms-of-service" element={<TermsOfService />} />
                          <Route path="/privacy-policy" element={<PrivacyPolicy />} />

                          {/* Protected Routes (Require Login / Signup) */}
                          <Route element={<ProtectedRoute />}>
                            {/* Protected deep-link for shared URLs */}
                            <Route path="/scholarship/:slug" element={<ScholarshipDeepLink />} />
                            <Route path="/opportunity/:id" element={<OpportunityDeepLink />} />
                            {navItems
                              .filter(({ to }) => !['/', '/about', '/terms-of-service', '/privacy-policy'].includes(to))
                              .map(({ to, page }) => (
                                <Route
                                  key={to}
                                  path={to}
                                  element={page}
                                />
                              ))}
                          </Route>
                        </Route>
                      </Routes>
                    </Suspense>
                  </RouteErrorBoundary>
                  <WhatsAppButton />
                  <AIAssistant />
                  <CookieConsent />
                </BrowserRouter>
              )}
            </TooltipProvider>
          </SidebarProvider>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
// Reviewed: academic catalog & interface consistency check (v2.0.2)
// Reviewed: academic catalog & interface consistency check (v2.1.277)
