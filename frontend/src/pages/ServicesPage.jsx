import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronDown, ClipboardList, Clock, Search } from "lucide-react";
import { getServices } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { parseRequirements } from "../utils/format";

const typeLabels = {
  appointment: "Appointment",
  request: "Request",
  both: "Appointment + Request",
};

const buttonClass = "rounded-md px-4 py-2 text-sm font-semibold";

function ServiceActions({ service, loggedIn }) {
  const canBook = service.type === "appointment" || service.type === "both";
  const canRequest = service.type === "request" || service.type === "both";

  if (!loggedIn) {
    return (
      <Link to="/login" className={`${buttonClass} bg-tup text-white hover:bg-tup-dark`}>
        Sign in to continue
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canBook && (
        <Link
          to={`/book/${service.id}`}
          className={`${buttonClass} bg-tup text-white hover:bg-tup-dark`}
        >
          Book
        </Link>
      )}
      {canRequest && (
        <Link
          to={`/requests?service=${service.id}`}
          className={`${buttonClass} border border-tup text-tup hover:bg-tup hover:text-white`}
        >
          Send request
        </Link>
      )}
    </div>
  );
}

function ServiceCard({ service, loggedIn }) {
  const [open, setOpen] = useState(false);
  const requirements = parseRequirements(service.requirements);
  const panelId = `req-${service.id}`;

  return (
    <article className="border border-gray-200 bg-white p-5 text-gray-900 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold">{service.name}</h3>
        <span className="shrink-0 bg-tup-light px-3 py-1 text-xs font-medium text-tup">
          {typeLabels[service.type]}
        </span>
      </div>

      {service.description && (
        <p className="mt-2 text-sm text-gray-600">{service.description}</p>
      )}

      {service.avg_minutes != null && (
        <p className="mt-2 flex items-center gap-1 text-sm text-gray-600">
          <Clock size={14} aria-hidden="true" /> About {service.avg_minutes} min per student
        </p>
      )}

      {requirements.length > 0 && (
        <div className="mt-4 border-t border-gray-200 pt-3">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={panelId}
            className="flex w-full items-center justify-between text-left text-sm font-semibold text-tup"
          >
            <span className="flex items-center gap-2">
              <ClipboardList size={16} aria-hidden="true" />
              What to bring ({requirements.length})
            </span>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
          {open && (
            <ul id={panelId} className="mt-3 list-disc space-y-1 pl-6 text-sm text-gray-700">
              {requirements.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4">
        <ServiceActions service={service} loggedIn={loggedIn} />
      </div>
    </article>
  );
}

export default function ServicesPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [officeFilter, setOfficeFilter] = useState(searchParams.get("office") || "all");

  function load() {
    setLoading(true);
    setError("");
    getServices()
      .then((response) => setServices(response.data))
      .catch(() => setError("Could not load services. Is the backend running?"))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  const officeNames = useMemo(
    () => [...new Set(services.map((s) => s.office_name))],
    [services]
  );

  const activeOffice =
    officeFilter === "all" || officeNames.includes(officeFilter) ? officeFilter : "all";

  const offices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((s) => activeOffice === "all" || s.office_name === activeOffice)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.description || "").toLowerCase().includes(q)
      )
      .reduce((groups, service) => {
        (groups[service.office_name] ||= []).push(service);
        return groups;
      }, {});
  }, [services, query, activeOffice]);

  if (loading) return <p className="p-8">Loading services...</p>;

  if (error) {
    return (
      <div className="p-8">
        <p className="text-red-700">{error}</p>
        <button onClick={load} className="mt-2 font-semibold underline">
          Try again
        </button>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 p-6 text-gray-900">
      <p className="text-xs font-semibold uppercase tracking-widest text-gray-700">Services</p>
      <h1 className="mt-1 text-3xl font-bold uppercase">Offices and Services</h1>
      <span className="mt-3 block h-0.5 w-20 bg-tup" aria-hidden="true" />
      <p className="mt-4 text-gray-700">
        Choose a service to see what you need to bring.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={18}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search services"
            aria-label="Search services"
            className="w-full rounded-md bg-white py-2 pl-10 pr-3 text-gray-900 placeholder-gray-500"
          />
        </div>
        <select
          value={activeOffice}
          onChange={(e) => setOfficeFilter(e.target.value)}
          aria-label="Filter by office"
          className="rounded-md bg-white px-3 py-2 text-gray-900"
        >
          <option value="all">All offices</option>
          {officeNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {Object.keys(offices).length === 0 && (
        <p className="mt-8 text-gray-700">
          No services match your search. Clear the search or choose "All offices".
        </p>
      )}

      {Object.entries(offices).map(([officeName, officeServices]) => (
        <section key={officeName} className="mt-8">
          <h2 className="mb-3 border-b-2 border-tup pb-1 text-xl font-bold text-tup-dark">
            {officeName}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {officeServices.map((service) => (
              <ServiceCard key={service.id} service={service} loggedIn={!!user} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}