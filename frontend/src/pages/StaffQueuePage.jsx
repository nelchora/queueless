import { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, Check, UserPlus, UserX } from "lucide-react";
import {
  addWalkIn,
  callNextStudent,
  getStaffQueue,
  updateAppointmentStatus,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatLongDate } from "../utils/format";

const REFRESH_MS = 15000;

const statusStyles = {
  Booked: "bg-blue-100 text-blue-800",
  Serving: "bg-amber-100 text-amber-800",
  Served: "bg-green-100 text-green-800",
  Cancelled: "bg-gray-200 text-gray-700",
  NoShow: "bg-red-100 text-red-800",
};

const statusLabels = { NoShow: "No-show" };

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        statusStyles[status] || "bg-gray-200 text-gray-700"
      }`}
    >
      {statusLabels[status] || status}
    </span>
  );
}

const inputClass = "w-full rounded-md bg-white px-3 py-2 text-gray-900 placeholder-gray-500";
const primaryButton =
  "inline-flex items-center gap-1 rounded-md bg-tup px-4 py-2 text-sm font-semibold text-white hover:bg-tup-dark disabled:opacity-50";
const outlineButton =
  "inline-flex items-center gap-1 rounded-md border border-tup px-3 py-1.5 text-sm font-semibold text-tup hover:bg-tup hover:text-white disabled:opacity-50";

export default function StaffQueuePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const today = new Date().toLocaleDateString("en-CA");

  const [date, setDate] = useState(today);
  const [officeId, setOfficeId] = useState("");
  const [data, setData] = useState({ offices: [], services: [], appointments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [walkIn, setWalkIn] = useState({ service_id: "", full_name: "", email: "" });

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const res = await getStaffQueue({ date, office_id: officeId || undefined });
        setData(res.data);
        setError("");
      } catch (err) {
        if (!silent) {
          setError(err.response?.data?.message || "Could not load the queue. Is the backend running?");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [date, officeId]
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function run(action, successText) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await action();
      setMessage({ type: "ok", text: successText(res) });
      await load(true);
      return true;
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Something went wrong." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const callNext = (service) =>
    run(
      () => callNextStudent({ service_id: service.id, date, office_id: officeId || undefined }),
      (res) => `Now serving #${res.data.queue_number} (${res.data.student_name}).`
    );

  const setStatus = (appt, status, text) =>
    run(() => updateAppointmentStatus(appt.id, status), () => text);

  function markNoShow(appt) {
    const ok = window.confirm(
      `Mark #${appt.queue_number} ${appt.student_name} as a no-show? Their slot will be released.`
    );
    if (ok) setStatus(appt, "NoShow", `#${appt.queue_number} marked as no-show.`);
  }

  async function submitWalkIn(e) {
    e.preventDefault();
    const ok = await run(
      () =>
        addWalkIn({
          service_id: Number(walkIn.service_id),
          full_name: walkIn.full_name,
          email: walkIn.email,
          office_id: officeId || undefined,
        }),
      (res) => `Walk-in added with queue number ${res.data.queue_number}.`
    );
    if (ok) setWalkIn({ ...walkIn, full_name: "", email: "" });
  }

  const walkInServices = data.services.filter((s) => s.type !== "request");

  const groups = useMemo(
    () =>
      data.services
        .map((service) => ({
          service,
          rows: data.appointments.filter((a) => a.service_id === service.id),
        }))
        .filter((g) => g.rows.length > 0 || g.service.type !== "request"),
    [data]
  );

  const shell = "mx-auto w-full max-w-5xl flex-1 px-5 py-10 text-gray-900";

  if (loading) return <main className={shell}>Loading...</main>;

  if (error) {
    return (
      <main className={shell}>
        <h1 className="text-3xl font-bold">Today's queue</h1>
        <p className="mt-4 text-red-700">{error}</p>
        <button onClick={() => load()} className="mt-2 font-semibold underline">
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Queue</h1>
      <p className="mt-1 text-gray-700">{formatLongDate(date)}. Refreshes every 15 seconds.</p>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="queue-date" className="mb-1 block text-sm">Date</label>
          <input
            id="queue-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || today)}
            className="rounded-md bg-white px-3 py-2 text-gray-900"
          />
        </div>
        {isAdmin && (
          <div>
            <label htmlFor="queue-office" className="mb-1 block text-sm">Office</label>
            <select
              id="queue-office"
              value={officeId}
              onChange={(e) => setOfficeId(e.target.value)}
              className="rounded-md bg-white px-3 py-2 text-gray-900"
            >
              <option value="">Choose an office</option>
              {data.offices.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-md px-4 py-3 ${
            message.type === "ok" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {message.text}
        </p>
      )}

      {isAdmin && !data.office_id && (
        <p className="mt-6 text-gray-700">Choose an office to see its queue.</p>
      )}

      {data.office_id && (
        <>
          <section className="mt-8 rounded-lg bg-white p-5 shadow-sm" aria-labelledby="walkin-title">
            <h2 id="walkin-title" className="flex items-center gap-2 text-xl font-bold">
              <UserPlus size={20} aria-hidden="true" /> Add a walk-in (today)
            </h2>
            <form onSubmit={submitWalkIn} className="mt-4 grid gap-3 md:grid-cols-4">
              <div>
                <label htmlFor="walkin-service" className="mb-1 block text-sm">Service</label>
                <select
                  id="walkin-service"
                  required
                  value={walkIn.service_id}
                  onChange={(e) => setWalkIn({ ...walkIn, service_id: e.target.value })}
                  className={`${inputClass} border border-gray-300`}
                >
                  <option value="">Choose a service</option>
                  {walkInServices.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="walkin-name" className="mb-1 block text-sm">Student name</label>
                <input
                  id="walkin-name"
                  required
                  value={walkIn.full_name}
                  onChange={(e) => setWalkIn({ ...walkIn, full_name: e.target.value })}
                  placeholder="Full name"
                  className={`${inputClass} border border-gray-300`}
                />
              </div>
              <div>
                <label htmlFor="walkin-email" className="mb-1 block text-sm">
                  Student email (optional)
                </label>
                <input
                  id="walkin-email"
                  type="email"
                  value={walkIn.email}
                  onChange={(e) => setWalkIn({ ...walkIn, email: e.target.value })}
                  placeholder="If they have an account"
                  className={`${inputClass} border border-gray-300`}
                />
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={busy} className={`${primaryButton} w-full justify-center`}>
                  Add walk-in
                </button>
              </div>
            </form>
          </section>

          <div className="mt-8 space-y-8">
            {groups.length === 0 && (
              <p className="text-gray-700">This office has no services yet.</p>
            )}

            {groups.map(({ service, rows }) => {
              const serving = rows.find((r) => r.status === "Serving");
              const waiting = rows.filter((r) => r.status === "Booked").length;
              return (
                <section key={service.id} aria-labelledby={`svc-${service.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-tup pb-2">
                    <div>
                      <h2 id={`svc-${service.id}`} className="text-xl font-bold text-tup-dark">
                        {service.name}
                      </h2>
                      <p className="text-sm text-gray-700">
                        {serving ? `Now serving #${serving.queue_number}` : "Nobody is being served"}
                        {" · "}
                        {waiting} waiting
                      </p>
                    </div>
                    {service.type !== "request" && (
                      <button
                        onClick={() => callNext(service)}
                        disabled={busy || waiting === 0}
                        className={primaryButton}
                      >
                        <BellRing size={16} aria-hidden="true" /> Call next
                      </button>
                    )}
                  </div>

                  {rows.length === 0 ? (
                    <p className="mt-3 text-gray-700">No appointments for this date.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {rows.map((a) => (
                        <li
                          key={a.id}
                          className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-4 shadow-sm"
                        >
                          <span className="w-12 text-center text-2xl font-bold text-tup">
                            {a.queue_number}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">
                              {a.student_name}
                              {a.is_walk_in ? (
                                <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                                  Walk-in
                                </span>
                              ) : null}
                            </p>
                            <p className="text-sm text-gray-600">Slot {a.time_slot}</p>
                          </div>
                          <StatusBadge status={a.status} />
                          <div className="flex flex-wrap gap-2">
                            {a.status === "Booked" && (
                              <button
                                disabled={busy}
                                onClick={() =>
                                  setStatus(a, "Serving", `Now serving #${a.queue_number} (${a.student_name}).`)
                                }
                                className={outlineButton}
                              >
                                <BellRing size={14} aria-hidden="true" /> Call
                              </button>
                            )}
                            {a.status === "Serving" && (
                              <button
                                disabled={busy}
                                onClick={() => setStatus(a, "Served", `#${a.queue_number} marked as served.`)}
                                className={outlineButton}
                              >
                                <Check size={14} aria-hidden="true" /> Mark served
                              </button>
                            )}
                            {(a.status === "Booked" || a.status === "Serving") && (
                              <button
                                disabled={busy}
                                onClick={() => markNoShow(a)}
                                className={outlineButton}
                              >
                                <UserX size={14} aria-hidden="true" /> No-show
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}