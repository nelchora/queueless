import { Check } from "lucide-react";

const styles = {
  Submitted: "bg-blue-100 text-blue-800",
  Processing: "bg-amber-100 text-amber-800",
  "Ready for Pickup": "bg-green-100 text-green-800",
  Claimed: "bg-gray-200 text-gray-700",
  Rejected: "bg-red-100 text-red-800",
};

export const requestSteps = ["Submitted", "Processing", "Ready for Pickup", "Claimed"];

export function RequestStatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        styles[status] || "bg-gray-200 text-gray-700"
      }`}
    >
      {status}
    </span>
  );
}

export function RequestProgress({ status }) {
  if (status === "Rejected") return null;
  const current = requestSteps.indexOf(status);

  return (
    <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Request progress">
      {requestSteps.map((step, i) => (
        <li
          key={step}
          aria-current={i === current ? "step" : undefined}
          className={`flex items-center gap-1 ${
            i <= current ? "font-semibold text-tup" : "text-gray-600"
          }`}
        >
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
              i <= current ? "bg-tup text-white" : "bg-gray-200 text-gray-700"
            }`}
          >
            {i < current ? <Check size={12} aria-hidden="true" /> : i + 1}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}