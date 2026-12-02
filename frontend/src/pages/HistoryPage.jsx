import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyAppointments, getMyRequests } from "../services/api";
import { RequestStatusBadge } from "../components/RequestStatus";
import AppointmentRating from "../components/AppointmentRating";
import { formatDateTime, formatLongDate } from "../utils/format";

const appointmentStyles = {
  Booked: "bg-blue-100 text-blue-800",
  Serving: "bg-amber-100 text-amber-800",
  Served: "bg-green-100 text-green-800",
  Cancelled: "bg-gray-200 text-gray-700",
  NoShow: "bg-red-100 text-red-800",
};

function AppointmentBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        appointmentStyles[status] || "bg-gray-200 text-gray-700"
      }`}
    >
      {status === "NoShow" ? "No-show" : status}
    </span>
  );
}

export default function HistoryPage() {
  const [appointments, setAppointments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [tab, setTab] = useState("appointments");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([getMyAppointments(), getMyRequests()])
      .then(([apptRes, reqRes]) => {
        if (!active) return;
        setAppointments(apptRes.data);
        setRequests(reqRes.data);
      })
      .catch(() => active && setError("Could not load your history. Is the backend running?"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";
  const tabClass = (active) =>
    `rounded-md px-4 py-2 text-sm font-semibold ${
      active ? "bg-tup text-white" : "bg-white text-tup hover:bg-tup/10"
    }`;

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">History</h1>
      <p className="mt-2 text-gray-700">Everything you have booked or requested.</p>

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          aria-pressed={tab === "appointments"}
          onClick={() => setTab("appointments")}
          className={tabClass(tab === "appointments")}
        >
          Appointments ({appointments.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === "requests"}
          onClick={() => setTab("requests")}
          className={tabClass(tab === "requests")}
        >
          Requests ({requests.length})
        </button>
      </div>

      {loading && <p className="mt-6">Loading...</p>}

      {error && (
        <div className="mt-6 text-red-700">
          <p>{error}</p>
          <button onClick={() => setReloadKey((k) => k + 1)} className="mt-2 font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && tab === "appointments" && (
        <section className="mt-6" aria-label="Appointment history">
          {appointments.length === 0 ? (
            <div className="rounded-lg bg-white p-5 shadow-sm">
              <p className="text-gray-700">You have not booked any appointments yet.</p>
              <Link to="/services" className="mt-2 inline-block font-semibold text-tup underline">
                Book an appointment
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {appointments.map((a) => (
                <li key={a.id} className="rounded-lg bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{a.service_name}</p>
                      <p className="text-sm text-gray-600">
                        {a.office_name} · {formatLongDate(a.appointment_date)} at {a.time_slot}
                      </p>
                      <p className="text-sm text-gray-600">Queue number {a.queue_number}</p>
                    </div>
                    <AppointmentBadge status={a.status} />
                  </div>
                  <AppointmentRating
                    appointment={a}
                    onRated={() => setReloadKey((k) => k + 1)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!loading && !error && tab === "requests" && (
        <section className="mt-6" aria-label="Request history">
          {requests.length === 0 ? (
            <div className="rounded-lg bg-white p-5 shadow-sm">
              <p className="text-gray-700">You have not sent any requests yet.</p>
              <Link to="/requests" className="mt-2 inline-block font-semibold text-tup underline">
                Send a request
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {requests.map((r) => (
                <li key={r.id} className="rounded-lg bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{r.service_name}</p>
                      <p className="text-sm text-gray-600">
                        {r.office_name} · {r.copies} {r.copies === 1 ? "copy" : "copies"} · Sent{" "}
                        {formatDateTime(r.created_at)}
                      </p>
                      <p className="text-sm text-gray-600">{r.purpose}</p>
                    </div>
                    <RequestStatusBadge status={r.status} />
                  </div>
                  {r.remarks && (
                    <p className="mt-3 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
                      <span className="font-semibold">Staff remarks: </span>
                      {r.remarks}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}