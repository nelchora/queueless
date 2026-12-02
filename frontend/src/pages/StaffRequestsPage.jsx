import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { getStaffRequests, updateStaffRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { RequestProgress, RequestStatusBadge } from "../components/RequestStatus";
import { formatDateTime } from "../utils/format";

const REFRESH_MS = 30000;

const statuses = ["Submitted", "Processing", "Ready for Pickup", "Claimed", "Rejected"];

const transitions = {
  Submitted: ["Processing", "Rejected"],
  Processing: ["Ready for Pickup", "Rejected"],
  "Ready for Pickup": ["Claimed", "Rejected"],
  Claimed: [],
  Rejected: [],
};

const actionLabels = {
  Processing: "Start processing",
  "Ready for Pickup": "Mark ready for pickup",
  Claimed: "Mark as claimed",
  Rejected: "Reject",
};

const primaryButton =
  "rounded-md bg-tup px-4 py-2 text-sm font-semibold text-white hover:bg-tup-dark disabled:opacity-50";
const outlineButton =
  "rounded-md border border-tup px-4 py-2 text-sm font-semibold text-tup hover:bg-tup hover:text-white disabled:opacity-50";

function RequestCard({ request, busy, onUpdate }) {
  const [remarks, setRemarks] = useState(request.remarks || "");
  const [localError, setLocalError] = useState("");
  const options = transitions[request.status] || [];
  const isFinal = options.length === 0;
  const changed = remarks.trim() !== (request.remarks || "");

  function move(next) {
    setLocalError("");
    if (next === "Rejected") {
      if (!remarks.trim()) {
        setLocalError("Add a remark explaining why this request is rejected.");
        return;
      }
      if (!window.confirm(`Reject this request from ${request.student_name}?`)) return;
    }
    onUpdate(request, { status: next, remarks: remarks.trim() });
  }

  return (
    <li className="rounded-lg bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{request.service_name}</p>
          <p className="text-gray-700">
            {request.student_name} · {request.student_email}
          </p>
        </div>
        <RequestStatusBadge status={request.status} />
      </div>

      <p className="mt-2 text-sm text-gray-700">
        {request.copies} {request.copies === 1 ? "copy" : "copies"} · {request.purpose}
      </p>
      <p className="text-sm text-gray-600">
        {request.office_name} · Sent {formatDateTime(request.created_at)}
      </p>

      <RequestProgress status={request.status} />

      {isFinal ? (
        request.remarks && (
          <p className="mt-4 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
            <span className="font-semibold">Remarks: </span>
            {request.remarks}
          </p>
        )
      ) : (
        <div className="mt-4">
          <label htmlFor={`remarks-${request.id}`} className="mb-1 block text-sm font-semibold">
            Remarks for the student
          </label>
          <textarea
            id={`remarks-${request.id}`}
            rows={2}
            maxLength={255}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="For example: Please bring your clearance and official receipt."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500"
          />

          {localError && (
            <p className="mt-2 rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{localError}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((next) => (
              <button
                key={next}
                type="button"
                disabled={busy}
                onClick={() => move(next)}
                className={next === "Rejected" ? outlineButton : primaryButton}
              >
                {actionLabels[next]}
              </button>
            ))}
            {changed && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onUpdate(request, { remarks: remarks.trim() })}
                className={outlineButton}
              >
                Save remarks
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export default function StaffRequestsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [statusFilter, setStatusFilter] = useState("");
  const [officeId, setOfficeId] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ offices: [], requests: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const res = await getStaffRequests({
          status: statusFilter || undefined,
          q: search || undefined,
          office_id: officeId || undefined,
        });
        setData(res.data);
        setError("");
      } catch (err) {
        if (!silent) {
          setError(err.response?.data?.message || "Could not load the requests. Is the backend running?");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter, search, officeId]
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function update(request, body) {
    setBusy(true);
    setMessage(null);
    try {
      await updateStaffRequest(request.id, body);
      setMessage({
        type: "ok",
        text: body.status
          ? `Request from ${request.student_name} is now ${body.status}.`
          : "Remarks saved.",
      });
      await load(true);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  const shell = "mx-auto w-full max-w-5xl flex-1 px-5 py-10 text-gray-900";
  const fieldClass = "rounded-md bg-white px-3 py-2 text-gray-900";

  if (error) {
    return (
      <main className={shell}>
        <h1 className="text-3xl font-bold">Requests</h1>
        <p className="mt-4 text-red-700">{error}</p>
        <button onClick={() => load()} className="mt-2 font-semibold underline">
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Requests</h1>
      <p className="mt-1 text-gray-700">Update the status and leave remarks. Refreshes every 30 seconds.</p>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="req-search" className="mb-1 block text-sm">Search</label>
          <Search
            size={18}
            aria-hidden="true"
            className="absolute bottom-2.5 left-3 text-gray-500"
          />
          <input
            id="req-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Student, email, service, or purpose"
            className={`${fieldClass} w-full pl-10 placeholder-gray-500`}
          />
        </div>
        <div>
          <label htmlFor="req-status" className="mb-1 block text-sm">Status</label>
          <select
            id="req-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={fieldClass}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        {isAdmin && (
          <div>
            <label htmlFor="req-office" className="mb-1 block text-sm">Office</label>
            <select
              id="req-office"
              value={officeId}
              onChange={(e) => setOfficeId(e.target.value)}
              className={fieldClass}
            >
              <option value="">All offices</option>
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

      {loading && <p className="mt-6">Loading...</p>}

      {!loading && data.requests.length === 0 && (
        <p className="mt-6 rounded-lg bg-white p-5 text-gray-700 shadow-sm">
          No requests match. Clear the search or choose "All statuses".
        </p>
      )}

      {!loading && data.requests.length > 0 && (
        <ul className="mt-6 space-y-4">
          {data.requests.map((r) => (
            <RequestCard
              key={`${r.id}-${r.status}-${r.remarks || ""}`}
              request={r}
              busy={busy}
              onUpdate={update}
            />
          ))}
        </ul>
      )}
    </main>
  );
}