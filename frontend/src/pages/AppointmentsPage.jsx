import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BellRing, CalendarCheck, Clock, Users, Megaphone } from "lucide-react";
import { cancelAppointment, getMyAppointments } from "../services/api";
import { formatLongDate } from "../utils/format";

const REFRESH_MS = 15000;

const statusStyles = {
  Booked: "bg-blue-100 text-blue-800",
  Serving: "bg-amber-100 text-amber-800",
  Served: "bg-green-100 text-green-800",
  Cancelled: "bg-gray-200 text-gray-700",
};

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        statusStyles[status] || "bg-red-100 text-red-800"
      }`}
    >
      {status}
    </span>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-md bg-gray-50 p-3">
      <p className="flex items-center gap-1 text-xs text-gray-600">
        <Icon size={14} aria-hidden="true" /> {label}
      </p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function ActiveCard({ appt, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const today = new Date().toLocaleDateString("en-CA");
  const isToday = appt.appointment_date === today;
  const isServing = appt.status === "Serving";
  const isNext = appt.status === "Booked" && isToday && Number(appt.people_ahead) === 0;

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await cancelAppointment(appt.id);
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || "Could not cancel. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg bg-white p-5 shadow-sm">
      {isServing && (
        <p className="mb-4 flex items-center gap-2 rounded-md bg-amber-100 px-4 py-3 font-semibold text-amber-900">
          <BellRing size={18} aria-hidden="true" /> It is your turn. Please go to the{" "}
          {appt.office_name} now.
        </p>
      )}
      {isNext && (
        <p className="mb-4 flex items-center gap-2 rounded-md bg-green-100 px-4 py-3 font-semibold text-green-900">
          <Megaphone size={18} aria-hidden="true" /> You are next. Please be at the{" "}
          {appt.office_name}.
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="text-center sm:border-r sm:border-gray-200 sm:pr-6">
          <p className="text-sm text-gray-600">Your queue number</p>
          <p className="text-5xl font-bold text-tup">{appt.queue_number}</p>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-lg font-semibold">{appt.service_name}</p>
            <StatusBadge status={appt.status} />
          </div>
          <p className="text-gray-600">{appt.office_name}</p>
          <p className="mt-1 text-gray-700">
            {formatLongDate(appt.appointment_date)} at {appt.time_slot}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Stat
          icon={BellRing}
          label="Now serving"
          value={appt.now_serving != null ? `#${appt.now_serving}` : "Not started"}
        />
        <Stat
          icon={Users}
          label="People ahead of you"
          value={isServing ? "0" : appt.people_ahead ?? "-"}
        />
        <Stat
          icon={Clock}
          label="Estimated wait"
          value={isServing ? "Now" : appt.estimated_wait != null ? `${appt.estimated_wait} min` : "-"}
        />
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{error}</p>
      )}

      {appt.status === "Booked" && (
        <div className="mt-4">
          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              className="rounded-md border border-tup px-4 py-2 text-sm font-semibold text-tup hover:bg-tup hover:text-white"
            >
              Cancel appointment
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-semibold">Cancel this appointment?</p>
              <button
                onClick={cancel}
                disabled={busy}
                className="rounded-md bg-tup px-4 py-2 text-sm font-semibold text-white hover:bg-tup-dark disabled:opacity-50"
              >
                {busy ? "Cancelling..." : "Yes, cancel"}
              </button>
              <button
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="rounded-md border border-gray-400 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
              >
                Keep it
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function AppointmentsPage() {
  const { state } = useLocation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const res = await getMyAppointments();
      setItems(res.data);
      setUpdatedAt(new Date());
      setError("");
    } catch {
      if (!silent) setError("Could not load your appointments. Is the backend running?");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const current = items.filter((a) => a.status === "Booked" || a.status === "Serving");
  const past = items.filter((a) => a.status !== "Booked" && a.status !== "Serving");
  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";

  return (
    <main className={shell}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-3xl font-bold">My queue</h1>
        {updatedAt && (
          <p className="text-sm text-gray-700">
            Updated {updatedAt.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", second: "2-digit" })}.
            Refreshes every 15 seconds.
          </p>
        )}
      </div>

      {state?.justBooked != null && (
        <p className="mt-4 rounded-md bg-green-100 px-4 py-3 text-green-800">
          You are booked. Your queue number is <span className="font-bold">{state.justBooked}</span>.
        </p>
      )}

      {loading && <p className="mt-6">Loading...</p>}

      {error && (
        <div className="mt-6 text-red-700">
          <p>{error}</p>
          <button onClick={() => load()} className="mt-2 font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="mt-6" aria-labelledby="current-title">
            <h2 id="current-title" className="mb-3 text-2xl font-bold">Active appointments</h2>
            {current.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <CalendarCheck className="text-tup" size={26} aria-hidden="true" />
                  <p className="font-semibold">You have no active appointments</p>
                </div>
                <Link
                  to="/services"
                  className="rounded-md bg-tup px-5 py-2 font-semibold text-white hover:bg-tup-dark"
                >
                  Book now
                </Link>
              </div>
            ) : (
              <ul className="space-y-4">
                {current.map((a) => (
                  <ActiveCard key={a.id} appt={a} onChanged={() => load()} />
                ))}
              </ul>
            )}
          </section>

          {past.length > 0 && (
            <section className="mt-10" aria-labelledby="past-title">
              <h2 id="past-title" className="mb-3 text-2xl font-bold">Past appointments</h2>
              <ul className="space-y-3">
                {past.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-4 shadow-sm"
                  >
                    <div>
                      <p className="font-semibold">{a.service_name}</p>
                      <p className="text-sm text-gray-600">
                        {a.office_name} - {formatLongDate(a.appointment_date)} at {a.time_slot}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}