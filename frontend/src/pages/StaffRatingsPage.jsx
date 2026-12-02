import { useCallback, useEffect, useMemo, useState } from "react";
import { getStaffRatings } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Stars } from "../components/AppointmentRating";
import { formatDateTime } from "../utils/format";

export default function StaffRatingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [officeId, setOfficeId] = useState("");
  const [data, setData] = useState({ offices: [], services: [], comments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getStaffRatings({ office_id: officeId || undefined });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load the ratings. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }, [officeId]);

  useEffect(() => {
    load();
  }, [load]);

  const overall = useMemo(() => {
    const total = data.services.reduce((sum, s) => sum + Number(s.total), 0);
    if (total === 0) return null;
    const weighted = data.services.reduce((sum, s) => sum + Number(s.average) * Number(s.total), 0);
    return { average: weighted / total, total };
  }, [data.services]);

  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Service ratings</h1>
      <p className="mt-2 text-gray-700">
        What students said after they were served. Comments are anonymous.
      </p>

      {isAdmin && (
        <div className="mt-6">
          <label htmlFor="ratings-office" className="mb-1 block text-sm">Office</label>
          <select
            id="ratings-office"
            value={officeId}
            onChange={(e) => setOfficeId(e.target.value)}
            className="rounded-md bg-white px-3 py-2 text-gray-900"
          >
            <option value="">All offices</option>
            {data.offices.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
      )}

      {loading && <p className="mt-6">Loading...</p>}

      {error && (
        <div className="mt-6 text-red-700">
          <p>{error}</p>
          <button onClick={load} className="mt-2 font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && !overall && (
        <p className="mt-6 rounded-lg bg-white p-5 text-gray-700 shadow-sm">
          No ratings yet. They appear here after students rate a service they were served for.
        </p>
      )}

      {!loading && !error && overall && (
        <>
          <section className="mt-6 flex flex-wrap items-center gap-4 rounded-lg bg-white p-5 shadow-sm">
            <p className="text-5xl font-bold text-tup">{overall.average.toFixed(1)}</p>
            <div>
              <Stars value={overall.average} size={22} />
              <p className="mt-1 text-sm text-gray-700">
                Average from {overall.total} {overall.total === 1 ? "rating" : "ratings"}
              </p>
            </div>
          </section>

          <section className="mt-8" aria-labelledby="by-service-title">
            <h2 id="by-service-title" className="mb-3 text-2xl font-bold">By service</h2>
            <ul className="space-y-3">
              {data.services.map((s) => (
                <li
                  key={s.service_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="font-semibold">{s.service_name}</p>
                    <p className="text-sm text-gray-600">{s.office_name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Stars value={s.average} />
                    <span className="font-semibold">{Number(s.average).toFixed(1)}</span>
                    <span className="text-sm text-gray-600">
                      ({s.total} {Number(s.total) === 1 ? "rating" : "ratings"})
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8" aria-labelledby="comments-title">
            <h2 id="comments-title" className="mb-3 text-2xl font-bold">Recent comments</h2>
            {data.comments.length === 0 ? (
              <p className="rounded-lg bg-white p-5 text-gray-700 shadow-sm">
                Nobody has left a comment yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.comments.map((c) => (
                  <li key={c.id} className="rounded-lg border-l-4 border-tup bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{c.service_name}</p>
                      <Stars value={c.rating} />
                    </div>
                    <p className="mt-1 text-sm text-gray-700">{c.comment}</p>
                    <p className="mt-2 text-xs text-gray-600">{formatDateTime(c.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}