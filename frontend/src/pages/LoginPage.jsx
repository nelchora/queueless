import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarPlus,
  ChevronRight,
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
  "w-full rounded-sm bg-white px-3 py-2 text-gray-900 placeholder-gray-500";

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
          <span
            className="flex h-24 w-24 items-center justify-center bg-tup-dark text-4xl font-bold text-white"
            aria-hidden="true"
          >
            {getInitials(user.full_name)}
          </span>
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

  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-center text-3xl font-bold">
        {mode === "register"
          ? "Create Account"
          : loginAs === "staff"
          ? "Staff Login"
          : "Student Login"}
      </h1>
      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-sm bg-panel p-8 text-white shadow-2xl"
      >
        <h2 className="border-b border-white/70 pb-3 font-bold">
          User Authentication
        </h2>

        {mode === "login" && (
          <fieldset className="mt-5">
            <legend className="mb-2 text-sm">I am a:</legend>
            <div className="flex gap-6">
              {[
                { value: "student", label: "Student" },
                { value: "staff", label: "Staff" },
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <input
                    type="radio"
                    name="loginAs"
                    value={option.value}
                    checked={loginAs === option.value}
                    onChange={() => chooseType(option.value)}
                    className="h-4 w-4 accent-tup"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="mt-5 space-y-4">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-sm">Full name:</label>
              <input
                required
                placeholder="Full name"
                value={form.full_name}
                onChange={update("full_name")}
                className={inputClass}
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm">Email:</label>
            <input
              required
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={update("email")}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">Password:</label>
            <input
              required
              type="password"
              placeholder="Password (min 8 characters)"
              value={form.password}
              onChange={update("password")}
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-sm bg-red-100 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setForm({ full_name: "", email: "", password: "" });
              setError("");
            }}
            className="border border-white bg-tup px-4 py-2 text-sm hover:bg-tup-dark"
          >
            Clear Entries
          </button>
          <button
            type="submit"
            disabled={loading}
            className="border border-white bg-tup px-6 py-2 text-sm hover:bg-tup-dark disabled:opacity-50"
          >
            {loading ? "Please wait..." : mode === "login" ? "Login" : "Register"}
          </button>
        </div>

        {loginAs === "student" && (
          <p className="mt-5 text-sm">
            {mode === "login" ? "No account yet? " : "Already registered? "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Click here" : "Sign in"}
            </button>
          </p>
        )}
      </form>
    </main>
  );
}