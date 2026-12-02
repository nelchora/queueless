import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function MiniCalendar() {
  const today = new Date();
  const [view, setView] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const first = new Date(view.year, view.month, 1);
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const monthLabel = first.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const isToday = (d) =>
    d === today.getDate() &&
    view.month === today.getMonth() &&
    view.year === today.getFullYear();

  function shift(delta) {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <section aria-label="Calendar" className="border border-gray-300 bg-white text-gray-900">
      <div className="flex h-14 items-center justify-between bg-tup-dark px-4 text-white">
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Previous month"
          className="p-1 hover:bg-white/10"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h2 className="font-semibold">{monthLabel}</h2>
        <button
          type="button"
          onClick={() => shift(1)}
          aria-label="Next month"
          className="p-1 hover:bg-white/10"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-gray-200 text-center text-xs font-semibold text-gray-600">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-2">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 p-2 text-center text-sm">
        {cells.map((d, i) =>
          d === null ? (
            <span key={`empty-${i}`} />
          ) : (
            <span
              key={d}
              className={`py-2 ${
                isToday(d) ? "bg-tup font-bold text-white" : "text-gray-800"
              }`}
              aria-current={isToday(d) ? "date" : undefined}
            >
              {d}
            </span>
          )
        )}
      </div>
    </section>
  );
}