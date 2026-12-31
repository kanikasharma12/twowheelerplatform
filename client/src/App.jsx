/**
 * App.jsx — MotoRide Customer Website Routing & Auth Guard
 * Public routes: Home, Bikes catalog & detail, Pricing, About, FAQs, Contact, Login/Sign Up.
 * Protected customer routes: Checkout, My Rides, Account & KYC.
 */

import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { BookingProvider } from "./context/BookingContext";
import { BrandingProvider } from "./context/BrandingContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import HomePage from "./pages/HomePage";
import PricingPage from "./pages/PricingPage";
import AboutPage from "./pages/AboutPage";
import FaqsPage from "./pages/FaqsPage";
import ContactPage from "./pages/ContactPage";
import VehiclesPage from "./pages/VehiclesPage";
import VehicleDetailPage from "./pages/VehicleDetailPage";
import PackageDetailPage from "./pages/PackageDetailPage";
import BookingCheckoutPage from "./pages/BookingCheckoutPage";
import MyRidesPage from "./pages/MyRidesPage";
import AccountKycPage from "./pages/AccountKycPage";
import CustomerLoginPage from "./pages/CustomerLoginPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import NotFoundPage from "./pages/NotFoundPage";
import FloatingSupportDock from "./components/common/FloatingSupportDock";

function ScrollToHash() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [pathname, hash]);

  return null;
}

function CustomerRoute({ children }) {
  const { isCustomerLoggedIn, sessionExpiredMessage } = useAuth();
  const location = useLocation();

  if (!isCustomerLoggedIn) {
    return (
      <Navigate
        to="/login"
        state={{ from: location, sessionExpired: Boolean(sessionExpiredMessage) }}
        replace
      />
    );
  }

  return children;
}

function AdminRoute({ children }) {
  const { isAdminLoggedIn } = useAuth();
  const location = useLocation();

  if (!isAdminLoggedIn) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#ffffff",
        color: "#0f172a",
      }}
    >
      <ScrollToHash />
      {!isAdminRoute && <Navbar />}
      <main style={{ flex: 1, width: "100%" }}>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/faqs" element={<FaqsPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Public Bike Browsing & Detail Pages */}
          <Route path="/vehicles" element={<VehiclesPage />} />
          <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
          <Route path="/packages/:slug" element={<PackageDetailPage />} />

          {/* Customer Auth Route */}
          <Route path="/login" element={<CustomerLoginPage />} />

          {/* Admin Auth & Dashboard Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />

          {/* Protected Customer Pages */}
          <Route
            path="/checkout"
            element={
              <CustomerRoute>
                <BookingCheckoutPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/my-rides"
            element={
              <CustomerRoute>
                <MyRidesPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/account"
            element={
              <CustomerRoute>
                <AccountKycPage />
              </CustomerRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <FloatingSupportDock />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <BrandingProvider>
        <AuthProvider>
          <BookingProvider>
            <AppShell />
          </BookingProvider>
        </AuthProvider>
      </BrandingProvider>
    </BrowserRouter>
  );
}
