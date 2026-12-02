import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Banknote,
  CalendarCheck,
  CalendarPlus,
  ChevronRight,
  FileText,
  GraduationCap,
  History,
  Laptop,
  ListChecks,
  Megaphone,
  MessageCircle,
  Star,
  Ticket,
  Users,
  UserPlus,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchNextAppointment } from "../services/api";
import MiniCalendar from "../components/MiniCalendar";
import AnnouncementsCard from "../components/AnnouncementsCard";

const studentActions = [
  { to: "/services", icon: CalendarPlus, title: "Book an appointment", text: "Pick an office, a date, and a time slot." },
  { to: "/requests", icon: FileText, title: "Send a request", text: "Ask for a TOR or other documents online." },
  { to: "/queue", icon: Ticket, title: "My queue number", text: "See your number and estimated waiting time." },
  { to: "/history", icon: History, title: "History", text: "Past appointments and request status." },
];

const staffActions = [
  { to: "/staff/queue", icon: ListChecks, title: "Today's queue", text: "Call the next student and update their status." },
  { to: "/staff/queue", icon: UserPlus, title: "Add walk-in", text: "Register a student who has no appointment." },
  { to: "/staff/requests", icon: FileText, title: "Requests", text: "Search requests, update status, add remarks." },
  { to: "/staff/ratings", icon: Star, title: "Service ratings", text: "See how students rated each service." },
];

const adminActions = [
  { to: "/admin/announcements", icon: Megaphone, title: "Announcements", text: "Post updates for students." },
  { to: "/admin/accounts", icon: Users, title: "Accounts and roles", text: "Manage staff and student accounts." },
];

const badgeColors = ["bg-tup-dark", "bg-tup", "bg-panel", "bg-[#a3333d]"];

const officeTiles = [
  { icon: FileText, label: "Registrar", office: "Registrar", color: "bg-tup-dark" },
  { icon: Banknote, label: "Cashier", office: "Cashier", color: "bg-tup" },
  { icon: GraduationCap, label: "Admissions", office: "Admissions", color: "bg-panel" },
  { icon: Users, label: "Student Affairs", office: "Office of Student Affairs (OSA)", color: "bg-[#a3333d]" },
  { icon: MessageCircle, label: "Guidance", office: "Guidance Office", color: "bg-[#8c4a4f]" },
  { icon: Laptop, label: "UITC", office: "University Information Technology Center (UITC)", color: "bg-[#c2384a]" },
];

const steps = [
  { title: "Book", text: "Choose an office and an open time slot." },
  { title: "Get your queue number", text: "It appears on this page right after you book." },
  { title: "Get served", text: "Arrive on time. Slots are released if you do not show up." },
];

function actionsFor(role) {
  if (role === "admin") return adminActions;
  if (role === "staff") return staffActions;
  return studentActions;
}

function ActionCard({ to, icon: Icon, title, text, index }) {
  return (
    <Link
      to={to}
      className="group relative flex flex-col border border-gray-200 bg-white p-5 pt-10 text-gray-900 shadow-sm transition hover:border-tup hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-tup"
    >
      <span
        className={`${badgeColors[index % badgeColors.length]} absolute -top-5 left-5 flex h-12 w-12 items-center justify-center text-white shadow-md`}
      >
        <Icon size={24} aria-hidden="true" />
      </span>
      <span className="block font-semibold">{title}</span>
      <span className="mt-1 block text-sm text-gray-600">{text}</span>
    </Link>
  );
}

function OfficeTile({ icon: Icon, label, office, color }) {
  return (
    <Link
      to={`/services?office=${encodeURIComponent(office)}`}
      className={`${color} flex aspect-[5/4] flex-col items-center justify-center gap-3 text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900`}
    >
      <Icon size={36} aria-hidden="true" />
      <span className="px-2 text-center text-sm font-bold uppercase tracking-wide">{label}</span>
    </Link>
  );
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" });
}

function NextAppointment({ appointment, loading }) {
  if (loading) {
    return (
      <div className="flex-1 bg-white p-6 text-gray-600 shadow-sm">
        Checking your appointments...
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="flex flex-1 flex-col justify-between gap-6 bg-white p-6 text-gray-900 shadow-sm">
        <div className="flex flex-col gap-4">
          <CalendarCheck className="text-tup" size={32} aria-hidden="true" />
          <div>
            <p className="font-semibold">No upcoming appointments</p>
            <p className="text-sm text-gray-600">Book a slot to get a queue number.</p>
          </div>
        </div>
        <Link
          to="/services"
          className="rounded-md bg-tup px-5 py-2 text-center font-semibold text-white hover:bg-tup-dark"
        >
          Book now
        </Link>
      </div>
    );
  }

  const office = appointment.office_name || appointment.office || "Office";
  const service = appointment.service_name || appointment.service || "";
  const date = formatDate(appointment.appointment_date || appointment.date);
  const time = appointment.time_slot || appointment.time || "";
  const queueNo = appointment.queue_number ?? appointment.queue_no;
  const wait = appointment.estimated_wait ?? appointment.estimated_waiting_time;

  return (
    <div className="flex flex-1 flex-col justify-between gap-6 bg-white p-6 text-gray-900 shadow-sm">
      <div className="flex flex-col gap-4">
        <div className="border-b border-gray-200 pb-4 text-center">
          <p className="text-sm text-gray-600">Your queue number</p>
          <p className="text-5xl font-bold text-tup">{queueNo ?? "-"}</p>
        </div>
        <div>
          <p className="text-lg font-semibold">
            {office}
            {service && <span className="font-normal text-gray-600"> - {service}</span>}
          </p>
          <p className="text-gray-600">
            {[date, time].filter(Boolean).join(" at ")}
          </p>
          {wait != null && (
            <p className="mt-1 text-sm text-gray-600">
              Estimated wait: <span className="font-semibold text-gray-900">{wait}{typeof wait === "number" ? " min" : ""}</span>
            </p>
          )}
        </div>
      </div>
      <Link
        to="/queue"
        className="rounded-md border border-tup px-5 py-2 text-center font-semibold text-tup hover:bg-tup hover:text-white"
      >
        View queue status
      </Link>
    </div>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const role = user?.role;
  const isStudent = user && role !== "staff" && role !== "admin";

  const [appointment, setAppointment] = useState(null);
  const [loadingAppt, setLoadingAppt] = useState(false);

  useEffect(() => {
    if (!isStudent) return undefined;
    let active = true;
    setLoadingAppt(true);
    fetchNextAppointment().then((appt) => {
      if (!active) return;
      setAppointment(appt);
      setLoadingAppt(false);
    });
    return () => {
      active = false;
    };
  }, [user?.email, isStudent]);

  const firstName = user?.full_name?.split(" ")[0];

  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-tup-dark text-white">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/tup-building.jpg')" }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-tup-dark/95 via-tup-dark/60 to-transparent"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-5 py-20 md:py-28">
          <h1 className="hero-in mt-2 max-w-2xl text-4xl font-bold md:text-5xl">
            {user ? `Welcome, ${firstName}!` : "Skip the line. Book your visit online."}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-red-100">
            {user
              ? role === "staff"
                ? "Here is what you can manage today."
                : role === "admin"
                ? "Manage announcements and accounts."
                : "What would you like to do today?"
              : "Book a schedule, send requests like a TOR online, and track your queue number for the registrar, cashier, and other offices."}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {!user && (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-tup hover:bg-tup-light"
                >
                  <LogIn size={18} aria-hidden="true" /> Sign in
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-white px-6 py-3 font-semibold text-white hover:bg-white/10"
                >
                  <UserPlus size={18} aria-hidden="true" /> Create account
                </Link>
              </>
            )}
            {isStudent && (
              <Link
                to="/services"
                className="rounded-lg bg-white px-6 py-3 font-semibold text-tup hover:bg-tup-light"
              >
                View services
              </Link>
            )}
            {role === "staff" && (
              <Link
                to="/staff/queue"
                className="rounded-lg bg-white px-6 py-3 font-semibold text-tup hover:bg-tup-light"
              >
                Go to today's queue
              </Link>
            )}
            {role === "admin" && (
              <Link
                to="/admin/announcements"
                className="rounded-lg bg-white px-6 py-3 font-semibold text-tup hover:bg-tup-light"
              >
                Post an announcement
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <div className="grid gap-6 md:grid-cols-[320px_1fr]">
          <MiniCalendar />
          <AnnouncementsCard />
        </div>

        {user && (
          <div className={`grid gap-6 ${isStudent ? "md:grid-cols-[320px_1fr]" : ""}`}>
            {isStudent && (
              <section className="flex flex-col" aria-labelledby="next-appt-title">
                <h2 id="next-appt-title" className="text-2xl font-bold text-gray-900">
                  Your next appointment
                </h2>
                <div className="mt-8 flex flex-1 flex-col">
                  <NextAppointment appointment={appointment} loading={loadingAppt} />
                </div>
              </section>
            )}

            <section aria-labelledby="actions-title">
              <h2 id="actions-title" className="text-2xl font-bold text-gray-900">
                Quick actions
              </h2>
              <div
                className={`mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 ${isStudent ? "" : "lg:grid-cols-4"}`}
              >
                {actionsFor(role).map((a, i) => (
                  <ActionCard key={a.title} {...a} index={i} />
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {(!user || isStudent) && (
        <section aria-labelledby="offices-title">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 md:grid-cols-2">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {officeTiles.map((tile) => (
                <OfficeTile key={tile.office} {...tile} />
              ))}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-700">Services</p>
              <h2 id="offices-title" className="mt-1 text-3xl font-bold uppercase text-gray-900">
                Our Offices
              </h2>
              <span className="mt-3 block h-0.5 w-20 bg-tup-dark" aria-hidden="true" />
              <h3 className="mt-8 text-lg font-bold uppercase text-gray-900">
                Book a visit or send a request
              </h3>
              <p className="mt-3 text-gray-800">
                Choose an office to see its services, what to bring, and open time slots.
                Some services are booked by appointment, and others are requests you send
                online, like a TOR.
              </p>
              <Link
                to="/services"
                className="mt-6 inline-block rounded-full bg-tup px-7 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-tup-dark"
              >
                Appointment now
              </Link>
            </div>
          </div>
        </section>
      )}

      {(!user || isStudent) && (
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-8">
          <section aria-labelledby="how-title">
            <h2 id="how-title" className="text-4xl font-bold text-gray-900">
              How it works
            </h2>
            <p className="mt-3 max-w-md text-gray-800">
              Three simple steps from booking to being served.
            </p>
            <ol className="mt-10 grid gap-10 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <div className="flex items-center gap-4">
                    <span className="text-5xl font-light text-tup-dark">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {i < steps.length - 1 && (
                      <span className="hidden flex-1 items-center md:flex" aria-hidden="true">
                        <span className="h-px flex-1 bg-tup-dark" />
                        <ChevronRight size={18} className="-ml-2 text-tup-dark" />
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-lg font-bold text-gray-900">{s.title}</p>
                  <p className="mt-1 text-sm text-gray-800">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      <style>{`
        @keyframes heroIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
        .hero-in { animation: heroIn 0.6s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .hero-in { animation: none; } }
      `}</style>
    </main>
  );
}