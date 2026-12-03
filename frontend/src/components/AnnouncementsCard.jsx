import { Megaphone } from "lucide-react";
import { formatDateTime } from "../utils/format";

function DateBlock({ value }) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return <span className="h-16 w-16 shrink-0 bg-tup-light" aria-hidden="true" />;
  }
  return (
    <span
      className="flex h-16 w-16 shrink-0 flex-col items-center justify-center bg-tup-light text-tup-dark"
      aria-hidden="true"
    >
      <span className="text-2xl font-bold leading-none">{d.getDate()}</span>
      <span className="mt-1 text-xs font-semibold uppercase tracking-wide">
        {d.toLocaleDateString("en-US", { month: "short" })}
      </span>
    </span>
  );
}

export default function AnnouncementsCard({ items }) {
  return (
    <section
      aria-label="Announcements"
      className="flex flex-col border border-gray-300 bg-white text-gray-900"
    >
      <h2 className="flex h-12 shrink-0 items-center gap-2 bg-tup-dark px-4 font-semibold text-white">
        <Megaphone size={20} aria-hidden="true" />
        Announcements
      </h2>

      <div className="flex-1">
        {items === null ? (
          <p className="p-4">Loading...</p>
        ) : items.length === 0 ? (
          <p className="p-4 text-gray-600">No announcements right now.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {items.map((a) => (
              <li key={a.id} className="flex gap-4 p-4">
                <DateBlock value={a.created_at} />
                <div className="min-w-0">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-xs text-gray-500">{formatDateTime(a.created_at)}</p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-700">
                    {a.content}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}