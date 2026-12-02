import { BrowserRouter, Routes, Route, Link, NavLink, Navigate } from "react-router-dom";
import { LogOut, Clock, MapPin, Phone } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import ServicesPage from "./pages/ServicesPage";
import BookingPage from "./pages/BookingPage";
import AppointmentsPage from "./pages/AppointmentsPage";
import StaffQueuePage from "./pages/StaffQueuePage";
import RequestsPage from "./pages/RequestsPage";
import HistoryPage from "./pages/HistoryPage";
import StaffRequestsPage from "./pages/StaffRequestsPage";
import StaffRatingsPage from "./pages/StaffRatingsPage";
import AdminAnnouncementsPage from "./pages/AdminAnnouncementsPage";
import AdminAccountsPage from "./pages/AdminAccountsPage";

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Header() {
  const { user, logout } = useAuth();

  const linkClass = ({ isActive }) =>
    `rounded px-3 py-1 hover:bg-white/10 ${isActive ? "bg-white/15 font-semibold" : ""}`;

  return (
    <header className="bg-gradient-to-r from-tup-dark via-tup to-tup-dark text-white shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link to="/" className="flex items-center gap-3">
          <img
            src="/tup-logo.png"
            alt=""
            className="h-12 w-12"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div>
            <p className="text-base font-bold uppercase leading-tight sm:text-lg md:text-xl">
              Technological University of the Philippines - Manila
            </p>
            <p className="hidden text-sm text-red-100 sm:block">
              Online Appointment and Request System
            </p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-2 sm:gap-4">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <NavLink to="/services" className={linkClass}>Services</NavLink>
          <NavLink to="/login" className={linkClass}>
            {user ? user.full_name : "Sign In"}
          </NavLink>
          {user && (
            <button
              onClick={logout}
              className="inline-flex items-center gap-1 rounded border border-white/70 px-3 py-1 hover:bg-white/10"
            >
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bg-tup-dark text-red-100">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-8 text-sm md:grid-cols-3">
        <div>
          <p className="font-semibold text-white">Technological University of the Philippines - Manila</p>
          <p className="flex items-center gap-2"><MapPin size={16} aria-hidden="true" /> San Marcelino St, Ayala Blvd, Ermita, Manila, 1000</p>
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2"><Clock size={16} aria-hidden="true" /> Mon to Thurs, 8:00 AM - 5:00 PM</p>
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2"><Phone size={16} aria-hidden="true" /> (+63 2) 5301-3001 </p>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <Header />
          <div className="flex flex-1 flex-col">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/login" element={<LoginPage />} />

              <Route path="/book/:serviceId" element={<ProtectedRoute><BookingPage /></ProtectedRoute>} />
              <Route path="/queue" element={<ProtectedRoute><AppointmentsPage /></ProtectedRoute>} />
              <Route path="/requests" element={<ProtectedRoute><RequestsPage /></ProtectedRoute>} />
              <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />

              <Route path="/staff/queue" element={<ProtectedRoute roles={["staff", "admin"]}><StaffQueuePage /></ProtectedRoute>} />
              <Route path="/staff/requests" element={<ProtectedRoute roles={["staff", "admin"]}><StaffRequestsPage /></ProtectedRoute>} />
              <Route path="/staff/ratings" element={<ProtectedRoute roles={["staff", "admin"]}><StaffRatingsPage /></ProtectedRoute>} />

              <Route path="/admin/announcements" element={<ProtectedRoute roles={["admin"]}><AdminAnnouncementsPage /></ProtectedRoute>} />
              <Route path="/admin/accounts" element={<ProtectedRoute roles={["admin"]}><AdminAccountsPage /></ProtectedRoute>} />

              <Route path="*" element={<p className="flex-1 p-8">Page not found.</p>} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}