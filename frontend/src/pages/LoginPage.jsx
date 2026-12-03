import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarPlus,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  History,
  ListChecks,
  LogOut,
  Megaphone,
  Star,
  Ticket,
  User,
  Users,
} from "lucide-react";
import { loginUser, registerUser } from "../services/api";
import { useAuth } from "../context/AuthContext";

const inputClass =
  "w-full rounded-sm border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-tup focus:outline-none focus:ring-2 focus:ring-tup/30";

const shortcutsByRole = {
  student: [
    { to: "/queue", icon: Ticket, label: "My queue number" },
    { to: "/history", icon: History, label: "History" },
    { to: "/requests", icon: FileText, label: "Send a request" },
    { to: "/services", icon: CalendarPlus, label: "Book an appointment" },
  ],
  staff: [
    { to: "/staff/queue", icon: ListChecks, label: "Today's queue" },
    { to: "/staff/requests", icon: FileText, label: "Requests" },
    { to: "/staff/ratings", icon: Star, label: "Service ratings" },
  ],
  admin: [
    { to: "/admin/announcements", icon: Megaphone, label: "Announcements" },
    { to: "/admin/accounts", icon: Users, label: "Accounts and roles" },
    { to: "/staff/ratings", icon: Star, label: "Service ratings" },
  ],
};

function getInitials(name) {
  const letters = String(name || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
  return letters || "?";
}

function capitalize(value) {
  const text = String(value || "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function AccountView({ user, onLogout }) {
  const shortcuts = shortcutsByRole[user.role] || shortcutsByRole.student;
  const details = [
    ["Full name", user.full_name],
    ["Email", user.email],
    ["Role", capitalize(user.role)],
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 text-gray-900">
      <p className="text-xs font-semibold uppercase tracking-widest text-gray-700">Account</p>
      <h1 className="mt-1 text-3xl font-bold uppercase">My Account</h1>
      <span className="mt-3 block h-0.5 w-20 bg-tup-dark" aria-hidden="true" />

      <div className="mt-8 grid items-start gap-6 md:grid-cols-[320px_1fr]">
        <section
          aria-label="Profile"
          className="flex flex-col items-center border border-gray-300 bg-white p-8 text-center shadow-sm"
        >
          <img
            src="https://i.pinimg.com/736x/32/9b/54/329b54d07444f009b0634f438db9a449.jpg"
            alt={`${user.full_name} profile picture`}
            referrerPolicy="no-referrer"
            className="h-24 w-24 object-cover"
          />
          <h2 className="mt-5 break-words text-xl font-bold">{user.full_name}</h2>
          <p className="mt-1 break-all text-sm text-gray-600">{user.email}</p>
          <span className="mt-4 bg-tup-light px-3 py-1 text-xs font-semibold uppercase tracking-wide text-tup-dark">
            {user.role}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="mt-8 flex w-full items-center justify-center gap-2 border border-tup px-5 py-2 font-semibold text-tup hover:bg-tup hover:text-white"
          >
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </section>

        <div className="space-y-6">
          <section aria-label="Account details" className="border border-gray-300 bg-white">
            <h2 className="flex h-14 items-center gap-2 bg-tup-dark px-4 font-semibold text-white">
              <User size={20} aria-hidden="true" />
              Account details
            </h2>
            <dl>
              {details.map(([label, value]) => (
                <div
                  key={label}
                  className="grid gap-1 border-b border-gray-200 px-4 py-3 last:border-b-0 sm:grid-cols-[160px_1fr]"
                >
                  <dt className="text-sm text-gray-600">{label}</dt>
                  <dd className="break-all font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-label="Shortcuts" className="border border-gray-300 bg-white">
            <h2 className="flex h-14 items-center gap-2 bg-tup-dark px-4 font-semibold text-white">
              <ListChecks size={20} aria-hidden="true" />
              Shortcuts
            </h2>
            <ul>
              {shortcuts.map(({ to, icon: Icon, label }) => (
                <li key={label} className="border-b border-gray-200 last:border-b-0">
                  <Link
                    to={to}
                    className="flex items-center justify-between px-4 py-3 hover:bg-tup-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-tup"
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={20} className="text-tup" aria-hidden="true" />
                      {label}
                    </span>
                    <ChevronRight size={18} className="text-gray-500" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [loginAs, setLoginAs] = useState("student");
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function chooseType(type) {
    setLoginAs(type);
    setError("");
    if (type === "staff") setMode("login");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response =
        mode === "login"
          ? await loginUser({
              email: form.email,
              password: form.password,
              login_as: loginAs,
            })
          : await registerUser(form);
      login(response.data);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  if (user) {
    return <AccountView user={user} onLogout={logout} />;
  }

  const isRegister = mode === "register";

  return (
    <main className="mx-auto w-full max-w-md px-5 py-10">
      <div className="overflow-hidden rounded-xl bg-panel shadow-2xl">
        <div className="bg-tup-dark px-6 py-4">
          <h1 className="text-xl font-bold text-white">
            {isRegister ? "Create account" : "Sign in"}
          </h1>
          <p className="mt-0.5 text-sm text-white/80">
            {isRegister
              ? "Register as a student to book appointments."
              : loginAs === "staff"
              ? "Staff and admin accounts only."
              : "Use your student account."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-white">
          {!isRegister && (
            <div
              role="group"
              aria-label="I am a"
              className="grid grid-cols-2 gap-1 rounded-sm bg-black/20 p-1"
            >
              {[
                { value: "student", label: "Student" },
                { value: "staff", label: "Staff" },
              ].map((option) => {
                const active = loginAs === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseType(option.value)}
                    className={`rounded-sm py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-tup ${
                      active
                        ? "bg-tup text-white shadow-sm"
                        : "text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}

          {isRegister && (
            <div>
              <label htmlFor="full_name" className="mb-1 block text-sm font-semibold">
                Full name
              </label>
              <input
                id="full_name"
                required
                autoComplete="name"
                placeholder="Juan Dela Cruz"
                value={form.full_name}
                onChange={update("full_name")}
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold">
              Email
            </label>
            <input
              id="email"
              required
              type="email"
              autoComplete="email"
              placeholder="@tup.edu.ph.com"
              value={form.email}
              onChange={update("email")}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-semibold">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                required
                type={showPassword ? "text" : "password"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder="Password"
                value={form.password}
                onChange={update("password")}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-600 hover:text-tup focus-visible:outline focus-visible:outline-2 focus-visible:outline-tup"
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            {isRegister && (
              <p className="mt-1 text-xs text-white/70">At least 8 characters</p>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-sm bg-red-100 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-sm bg-tup py-2.5 font-semibold text-white hover:bg-tup-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tup disabled:opacity-50"
          >
            {loading ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
          </button>

          {loginAs === "student" && (
            <p className="text-center text-sm">
              {isRegister ? "Already registered? " : "No account yet? "}
              <button
                type="button"
                className="font-semibold underline hover:text-white/80"
                onClick={() => {
                  setMode(isRegister ? "login" : "register");
                  setError("");
                }}
              >
                {isRegister ? "Sign in" : "Create one"}
              </button>
            </p>
          )}
        </form>
      </div>
    </main>
  );
}