import { useState } from "react";
import { Star } from "lucide-react";
import { rateAppointment } from "../services/api";

export function Stars({ value, size = 16 }) {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          aria-hidden="true"
          fill={n <= rounded ? "currentColor" : "none"}
          className={n <= rounded ? "text-amber-500" : "text-gray-400"}
        />
      ))}
    </span>
  );
}

export default function AppointmentRating({ appointment, onRated }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (appointment.status !== "Served") return null;

  if (appointment.rating) {
    return (
      <p className="mt-3 flex items-center gap-2 text-sm text-gray-700">
        You rated this <Stars value={appointment.rating} />
      </p>
    );
  }

  async function submit(e) {
    e.preventDefault();
    if (rating < 1) {
      setError("Choose a rating from 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await rateAppointment({ appointment_id: appointment.id, rating, comment });
      onRated();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save your rating. Please try again.");
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 rounded-md border border-tup px-3 py-1.5 text-sm font-semibold text-tup hover:bg-tup hover:text-white"
      >
        Rate this service
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-md bg-gray-50 p-4">
      <p className="text-sm font-semibold">How was {appointment.service_name}?</p>

      <div className="mt-2 flex gap-1" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            aria-pressed={rating === n}
            onClick={() => setRating(n)}
            className="rounded p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tup"
          >
            <Star
              size={28}
              aria-hidden="true"
              fill={n <= rating ? "currentColor" : "none"}
              className={n <= rating ? "text-amber-500" : "text-gray-400"}
            />
          </button>
        ))}
      </div>

      <label htmlFor={`rating-comment-${appointment.id}`} className="mt-3 block text-sm">
        Comment (optional)
      </label>
      <input
        id={`rating-comment-${appointment.id}`}
        maxLength={255}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Tell us what went well or what we can improve"
        className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500"
      />

      {error && (
        <p className="mt-3 rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{error}</p>
      )}

      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-tup px-4 py-2 text-sm font-semibold text-white hover:bg-tup-dark disabled:opacity-50"
        >
          {busy ? "Sending..." : "Send rating"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="rounded-md border border-gray-400 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
        >
          Not now
        </button>
      </div>
    </form>
  );
}