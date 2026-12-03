import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Banknote,
  Building2,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  Laptop,
  MessageCircle,
  Search,
  Users,
} from "lucide-react";
import { getServices } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { parseRequirements } from "../utils/format";

const typeStyles = {
  appointment: { label: "Appointment", icon: CalendarDays, className: "bg-tup text-white" },
  request: { label: "Request", icon: FileText, className: "border border-tup bg-white text-tup" },
  both: { label: "Appointment + Request", icon: CalendarDays, className: "bg-panel text-white" },
};

const typeOptions = [
  { value: "all", label: "All types" },
  { value: "appointment", label: "Appointment" },
  { value: "request", label: "Request" },
];

const officeStyles = {
  Registrar: { icon: FileText, color: "bg-tup-dark", short: "Registrar" },
  Cashier: { icon: Banknote, color: "bg-tup", short: "Cashier" },
  Admissions: { icon: GraduationCap, color: "bg-panel", short: "Admissions" },
  "Office of Student Affairs (OSA)": { icon: Users, color: "bg-[#a3333d]", short: "Student Affairs" },
  "Guidance Office": { icon: MessageCircle, color: "bg-[#8c4a4f]", short: "Guidance" },
  "University Information Technology Center (UITC)": { icon: Laptop, color: "bg-[#c2384a]", short: "UITC" },
};

function officeStyle(name) {
  return officeStyles[name] || { icon: Building2, color: "bg-tup-dark", short: name };
}

function chipClass(selected, color) {
  return `h-10 border px-4 text-sm font-semibold transition ${
    selected
      ? `${color} border-transparent text-white`
      : "border-gray-300 bg-white text-gray-900 hover:border-tup"
  }`;
}

const buttonClass = "rounded-md px-4 py-2 text-sm font-semibold";

function ServiceActions({ service, loggedIn }) {
  const canBook = service.type === "appointment" || service.type === "both";
  const canRequest = service.type === "request" || service.type === "both";

  if (!loggedIn) {
    return (
      <Link to="/login" className={`${buttonClass} inline-block bg-tup text-white hover:bg-tup-dark`}>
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
          Book a slot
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
  const [showAll, setShowAll] = useState(false);
  const requirements = parseRequirements(service.requirements);
  const visible = showAll ? requirements : requirements.slice(0, 3);
  const hiddenCount = requirements.length - 3;
  const type = typeStyles[service.type] || typeStyles.appointment;
  const TypeIcon = type.icon;
  const listId = `req-${service.id}`;

  return (
    <article className="flex flex-col border border-gray-200 bg-white p-5 text-gray-900 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold">{service.name}</h3>
        <span
          className={`${type.className} inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-xs font-semibold`}
        >
          <TypeIcon size={14} aria-hidden="true" />
          {type.label}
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
          <p className="flex items-center gap-2 text-sm font-semibold text-tup-dark">
            <ClipboardList size={16} aria-hidden="true" />
            What to bring
          </p>
          <ul id={listId} className="mt-2 list-disc space-y-1 pl-6 text-sm text-gray-700">
            {visible.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          {requirements.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              aria-expanded={showAll}
              aria-controls={listId}
              className="mt-2 text-sm font-semibold text-tup underline"
            >
              {showAll ? "Show less" : `+ ${hiddenCount} more`}
            </button>
          )}
        </div>
      )}

      <div className="mt-auto pt-4">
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
  const [typeFilter, setTypeFilter] = useState("all");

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((s) => activeOffice === "all" || s.office_name === activeOffice)
      .filter((s) => typeFilter === "all" || s.type === typeFilter || s.type === "both")
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.description || "").toLowerCase().includes(q)
      );
  }, [services, query, activeOffice, typeFilter]);

  const offices = useMemo(
    () =>
      filtered.reduce((groups, service) => {
        (groups[service.office_name] ||= []).push(service);
        return groups;
      }, {}),
    [filtered]
  );

  const filtersActive = query.trim() !== "" || activeOffice !== "all" || typeFilter !== "all";

  function clearFilters() {
    setQuery("");
    setOfficeFilter("all");
    setTypeFilter("all");
  }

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
      <span className="mt-3 block h-0.5 w-20 bg-tup-dark" aria-hidden="true" />
      <p className="mt-4 text-gray-700">
        Choose a service to see what you need to bring.
      </p>

      <div className="mt-6 space-y-3">
        <div className="relative">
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
            className="h-11 w-full rounded-md border border-gray-300 bg-white pl-10 pr-3 text-gray-900 placeholder-gray-500"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by office">
          <button
            type="button"
            aria-pressed={activeOffice === "all"}
            onClick={() => setOfficeFilter("all")}
            className={chipClass(activeOffice === "all", "bg-tup-dark")}
          >
            All offices
          </button>
          {officeNames.map((name) => {
            const style = officeStyle(name);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={activeOffice === name}
                onClick={() => setOfficeFilter(name)}
                className={chipClass(activeOffice === name, style.color)}
              >
                {style.short}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
            {typeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={typeFilter === option.value}
                onClick={() => setTypeFilter(option.value)}
                className={chipClass(typeFilter === option.value, "bg-tup-dark")}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-800" aria-live="polite">
            Showing {filtered.length} {filtered.length === 1 ? "service" : "services"}
            {filtersActive && (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-semibold text-tup-dark underline"
                >
                  Clear
                </button>
              </>
            )}
          </p>
        </div>
      </div>

      {filtered.length === 0 && (
        <p className="mt-8 text-gray-700">
          No services match your filters. Use Clear to see everything.
        </p>
      )}

      {Object.entries(offices).map(([officeName, officeServices]) => {
        const style = officeStyle(officeName);
        const Icon = style.icon;
        return (
          <section key={officeName} className="mt-10">
            <h2 className="mb-4 flex items-center gap-3 border-b-2 border-tup pb-3">
              <span
                className={`${style.color} flex h-10 w-10 shrink-0 items-center justify-center text-white`}
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              <span className="text-xl font-bold text-tup-dark">{officeName}</span>
              <span className="text-sm text-gray-700">
                · {officeServices.length} {officeServices.length === 1 ? "service" : "services"}
              </span>
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {officeServices.map((service) => (
                <ServiceCard key={service.id} service={service} loggedIn={!!user} />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}