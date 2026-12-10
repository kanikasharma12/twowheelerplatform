/**
 * dashboard/src/App.jsx — Standalone MotoRide Admin Operations Routing
 * Routes `/` (and sub-tabs) directly to AdminDashboardPage when authenticated,
 * or redirects unauthenticated staff to `/login`.
 */

import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { BookingProvider } from "./context/BookingContext";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminLoginPage from "./pages/AdminLoginPage";

function StaffRoute({ children }) {
  const { isStaffLoggedIn } = useAuth();
  if (!isStaffLoggedIn) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AdminAppRoutes() {
  const { isStaffLoggedIn } = useAuth();

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        backgroundColor: "#f8fafc",
        color: "#0f172a",
      }}
    >
      <Routes>
        <Route
          path="/login"
          element={isStaffLoggedIn ? <Navigate to="/" replace /> : <AdminLoginPage />}
        />
        <Route
          path="/*"
          element={
            <StaffRoute>
              <AdminDashboardPage />
            </StaffRoute>
          }
        />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BookingProvider>
          <AdminAppRoutes />
        </BookingProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
