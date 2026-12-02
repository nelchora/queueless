import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import { fetchAnnouncements } from "../services/api";
import { formatDateTime } from "../utils/format";

export default function AnnouncementsCard() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let active = true;
    fetchAnnouncements().then((list) => active && setItems(list));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Announcements"
      className="flex flex-col border border-gray-300 bg-white text-gray-900"
    >
      <h2 className="flex h-14 shrink-0 items-center gap-2 bg-tup-dark px-4 font-semibold text-white">
        <Megaphone size={20} aria-hidden="true" />
        Announcements
      </h2>

      <div className="flex-1 p-4">
        {items === null ? (
          <p>Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-gray-600">No announcements right now.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {items.map((a) => (
              <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-gray-500">{formatDateTime(a.created_at)}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-gray-700">{a.content}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}