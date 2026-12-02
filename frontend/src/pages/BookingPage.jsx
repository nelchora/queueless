import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardList, Clock, MapPin } from "lucide-react";
import { bookAppointment, getServices, getSlots } from "../services/api";
import { formatLongDate, parseRequirements } from "../utils/format";

export default function BookingPage() {
  const { serviceId } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    Promise.all([getServices(), getSlots(serviceId)])
      .then(([servicesRes, slotsRes]) => {
        if (!active) return;
        setService(servicesRes.data.find((s) => String(s.id) === String(serviceId)) || null);
        setSlots(slotsRes.data);
        setSelected(null);
      })
      .catch(() => active && setLoadError("Could not load this service. Is the backend running?"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [serviceId, reloadKey]);

  const days = useMemo(() => {
    const groups = {};
    slots.forEach((slot) => {
      (groups[slot.slot_date] ||= []).push(slot);
    });
    return Object.entries(groups);
  }, [slots]);

  async function confirm() {
    if (!selected) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await bookAppointment({
        service_id: Number(serviceId),
        slot_id: selected.id,
      });
      navigate("/queue", { state: { justBooked: res.data.queue_number } });
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Could not book. Please try again.");
      if (err.response?.status === 409) setReloadKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";

  if (loading) return <main className={shell}>Loading...</main>;

  if (loadError) {
    return (
      <main className={shell}>
        <p className="text-red-700">{loadError}</p>
        <button onClick={() => setReloadKey((k) => k + 1)} className="mt-2 font-semibold underline">
          Try again
        </button>
      </main>
    );
  }

  if (!service) {
    return (
      <main className={shell}>
        <p>We could not find that service.</p>
        <Link to="/services" className="mt-3 inline-block font-semibold text-tup underline">
          Back to services
        </Link>
      </main>
    );
  }

  if (service.type === "request") {
    return (
      <main className={shell}>
        <h1 className="text-3xl font-bold">{service.name}</h1>
        <p className="mt-3 text-gray-700">
          This service is handled by request, so there is nothing to book.
        </p>
        <Link
          to={`/requests?service=${service.id}`}
          className="mt-4 inline-block rounded-md bg-tup px-5 py-2 font-semibold text-white hover:bg-tup-dark"
        >
          Send a request
        </Link>
      </main>
    );
  }

  const requirements = parseRequirements(service.requirements);

  return (
    <main className={shell}>
      <Link to="/services" className="inline-flex items-center gap-1 text-sm font-semibold text-tup hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Back to services
      </Link>

      <h1 className="mt-3 text-3xl font-bold">Book: {service.name}</h1>
      <p className="mt-1 flex items-center gap-1 text-gray-700">
        <MapPin size={16} aria-hidden="true" /> {service.office_name}
      </p>
      {service.avg_minutes != null && (
        <p className="mt-1 flex items-center gap-1 text-sm text-gray-700">
          <Clock size={14} aria-hidden="true" /> About {service.avg_minutes} min per student
        </p>
      )}

      {requirements.length > 0 && (
        <section className="mt-6 rounded-lg bg-white p-5 shadow-sm" aria-labelledby="bring-title">
          <h2 id="bring-title" className="flex items-center gap-2 font-semibold text-tup">
            <ClipboardList size={18} aria-hidden="true" /> Bring these with you
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-gray-700">
            {requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-labelledby="slots-title">
        <h2 id="slots-title" className="text-2xl font-bold">Pick a time</h2>

        {days.length === 0 && (
          <p className="mt-3 text-gray-700">
            There are no open time slots right now. Please check again later.
          </p>
        )}

        <div className="mt-4 space-y-6">
          {days.map(([date, daySlots]) => (
            <div key={date}>
              <h3 className="font-semibold">{formatLongDate(date)}</h3>
              <div className="mt-2 flex flex-wrap gap-3">
                {daySlots.map((slot) => {
                  const full = slot.available <= 0;
                  const isSelected = selected?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={full}
                      aria-pressed={isSelected}
                      onClick={() => setSelected(slot)}
                      className={`rounded-md border px-4 py-2 text-left text-sm ${
                        full
                          ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400"
                          : isSelected
                          ? "border-tup bg-tup text-white"
                          : "border-tup/30 bg-white hover:border-tup"
                      }`}
                    >
                      <span className="block font-semibold">{slot.time_label}</span>
                      <span className="block text-xs">
                        {full ? "Full" : `${slot.available} left`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {days.length > 0 && (
        <section className="mt-8 rounded-lg bg-white p-5 shadow-sm">
          {selected ? (
            <p>
              You are booking <span className="font-semibold">{service.name}</span> on{" "}
              <span className="font-semibold">{formatLongDate(selected.slot_date)}</span> at{" "}
              <span className="font-semibold">{selected.time_label}</span>.
            </p>
          ) : (
            <p className="text-gray-700">Choose a time above to continue.</p>
          )}

          {submitError && (
            <p className="mt-3 rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{submitError}</p>
          )}

          <button
            onClick={confirm}
            disabled={!selected || submitting}
            className="mt-4 rounded-md bg-tup px-6 py-2 font-semibold text-white hover:bg-tup-dark disabled:opacity-50"
          >
            {submitting ? "Booking..." : "Confirm booking"}
          </button>
          <p className="mt-3 text-sm text-gray-600">
            You can cancel from My queue before your turn.
          </p>
        </section>
      )}
    </main>
  );
}