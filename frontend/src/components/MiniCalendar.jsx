import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(date) {
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export default function MiniCalendar({ events = [] }) {
  const today = new Date();
  const [view, setView] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const marked = new Set(
    events.map((e) => dateKey(new Date(e.created_at))).filter(Boolean)
  );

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
    <section
      aria-label="Calendar"
      className="flex flex-col border border-gray-300 bg-white text-gray-900"
    >
      <div className="flex h-12 shrink-0 items-center justify-between bg-tup-dark px-4 text-white">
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
          <span key={w} className="py-1.5">
            {w}
          </span>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-7 content-start p-2 text-center text-sm">
        {cells.map((d, i) => {
          if (d === null) return <span key={`empty-${i}`} />;
          const hasEvent = marked.has(dateKey(new Date(view.year, view.month, d)));
          const todayCell = isToday(d);
          return (
            <span
              key={d}
              className={`relative py-1.5 ${
                todayCell ? "bg-tup font-bold text-white" : "text-gray-800"
              }`}
              aria-current={todayCell ? "date" : undefined}
            >
              {d}
              {hasEvent && (
                <>
                  <span
                    className={`absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 ${
                      todayCell ? "bg-white" : "bg-tup"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="sr-only">, has an announcement</span>
                </>
              )}
            </span>
          );
        })}
      </div>

      <p className="flex items-center gap-2 border-t border-gray-200 px-4 py-2 text-xs text-gray-600">
        <span className="h-1.5 w-1.5 bg-tup" aria-hidden="true" />
        Day with an announcement
      </p>
    </section>
  );
}