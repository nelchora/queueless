import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ClipboardList, PackageCheck } from "lucide-react";
import { createRequest, getMyRequests, getServices } from "../services/api";
import { RequestProgress, RequestStatusBadge } from "../components/RequestStatus";
import { formatDateTime, parseRequirements } from "../utils/format";

const REFRESH_MS = 30000;
const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500";

export default function RequestsPage() {
  const [searchParams] = useSearchParams();
  const [services, setServices] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState({
    service_id: searchParams.get("service") || "",
    copies: 1,
    purpose: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([getServices(), getMyRequests()])
      .then(([servicesRes, requestsRes]) => {
        if (!active) return;
        setServices(servicesRes.data.filter((s) => s.type === "request" || s.type === "both"));
        setRequests(requestsRes.data);
      })
      .catch(() => active && setError("Could not load your requests. Is the backend running?"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        getMyRequests()
          .then((res) => setRequests(res.data))
          .catch(() => {});
      }
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const selected = services.find((s) => String(s.id) === String(form.service_id));
  const requirements = selected ? parseRequirements(selected.requirements) : [];

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    setSuccess("");
    try {
      await createRequest({
        service_id: Number(form.service_id),
        copies: Number(form.copies),
        purpose: form.purpose,
      });
      setSuccess("Your request was sent. You can track it below.");
      setForm({ ...form, copies: 1, purpose: "" });
      const res = await getMyRequests();
      setRequests(res.data);
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Could not send your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";

  if (loading) return <main className={shell}>Loading...</main>;

  if (error) {
    return (
      <main className={shell}>
        <h1 className="text-3xl font-bold">Send a request</h1>
        <p className="mt-4 text-red-700">{error}</p>
        <button onClick={() => setReloadKey((k) => k + 1)} className="mt-2 font-semibold underline">
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Send a request</h1>
      <p className="mt-2 text-gray-700">
        Ask for documents like your TOR online. You will see the status and any staff remarks here.
      </p>

      <section className="mt-6 rounded-lg bg-white p-5 shadow-sm" aria-labelledby="new-request-title">
        <h2 id="new-request-title" className="text-xl font-bold">New request</h2>

        {services.length === 0 ? (
          <p className="mt-3 text-gray-700">No services accept requests right now.</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="req-service" className="mb-1 block text-sm font-semibold">Service</label>
              <select
                id="req-service"
                required
                value={form.service_id}
                onChange={(e) => setForm({ ...form, service_id: e.target.value })}
                className={inputClass}
              >
                <option value="">Choose a service</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.office_name} - {s.name}
                  </option>
                ))}
              </select>
            </div>

            {selected && requirements.length > 0 && (
              <div className="rounded-md bg-gray-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-tup">
                  <ClipboardList size={16} aria-hidden="true" /> Bring these when you pick it up
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-gray-700">
                  {requirements.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
              <div>
                <label htmlFor="req-copies" className="mb-1 block text-sm font-semibold">Copies</label>
                <input
                  id="req-copies"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={form.copies}
                  onChange={(e) => setForm({ ...form, copies: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="req-purpose" className="mb-1 block text-sm font-semibold">Purpose</label>
                <input
                  id="req-purpose"
                  required
                  maxLength={255}
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  placeholder="For example: scholarship application"
                  className={inputClass}
                />
              </div>
            </div>

            {submitError && (
              <p className="rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{submitError}</p>
            )}
            {success && (
              <p role="status" className="rounded-md bg-green-100 px-3 py-2 text-sm text-green-800">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-tup px-6 py-2 font-semibold text-white hover:bg-tup-dark disabled:opacity-50"
            >
              {submitting ? "Sending..." : "Send request"}
            </button>
          </form>
        )}
      </section>

      <section className="mt-10" aria-labelledby="my-requests-title">
        <h2 id="my-requests-title" className="mb-3 text-2xl font-bold">My requests</h2>

        {requests.length === 0 ? (
          <p className="rounded-lg bg-white p-5 text-gray-700 shadow-sm">
            You have not sent any requests yet.
          </p>
        ) : (
          <ul className="space-y-4">
            {requests.map((r) => (
              <li key={r.id} className="rounded-lg bg-white p-5 shadow-sm">
                {r.status === "Ready for Pickup" && (
                  <p className="mb-4 flex items-center gap-2 rounded-md bg-green-100 px-4 py-3 font-semibold text-green-900">
                    <PackageCheck size={18} aria-hidden="true" /> Your document is ready. Pick it up at
                    the {r.office_name}.
                  </p>
                )}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-semibold">{r.service_name}</p>
                    <p className="text-gray-600">{r.office_name}</p>
                  </div>
                  <RequestStatusBadge status={r.status} />
                </div>
                <p className="mt-2 text-sm text-gray-700">
                  {r.copies} {r.copies === 1 ? "copy" : "copies"} · {r.purpose}
                </p>
                <p className="text-sm text-gray-600">Sent {formatDateTime(r.created_at)}</p>
                <RequestProgress status={r.status} />
                {r.remarks && (
                  <div className="mt-4 rounded-md border-l-4 border-tup bg-gray-50 p-3">
                    <p className="text-sm font-semibold">Staff remarks</p>
                    <p className="mt-1 text-sm text-gray-700">{r.remarks}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}