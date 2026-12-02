import { useCallback, useEffect, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { createUser, getUsers, updateUser } from "../services/api";
import { useAuth } from "../context/AuthContext";

const fieldClass = "rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500";
const primaryButton =
  "rounded-md bg-tup px-4 py-2 text-sm font-semibold text-white hover:bg-tup-dark disabled:opacity-50";
const outlineButton =
  "rounded-md border border-tup px-4 py-2 text-sm font-semibold text-tup hover:bg-tup hover:text-white disabled:opacity-50";

function UserRow({ account, offices, isSelf, busy, onSave }) {
  const initialOffice = account.office_id ? String(account.office_id) : "";
  const [role, setRole] = useState(account.role);
  const [officeId, setOfficeId] = useState(initialOffice);

  const changed = role !== account.role || (role === "staff" && officeId !== initialOffice);
  const canSave = changed && (role !== "staff" || officeId !== "");

  function toggleActive() {
    if (account.is_active) {
      const ok = window.confirm(
        `Deactivate ${account.full_name}? They will not be able to log in until you reactivate the account.`
      );
      if (!ok) return;
    }
    onSave(account, { is_active: !account.is_active }, `${account.full_name} is now ${account.is_active ? "deactivated" : "active"}.`);
  }

  return (
    <li className="rounded-lg bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {account.full_name}
            {isSelf && (
              <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                You
              </span>
            )}
          </p>
          <p className="text-sm text-gray-600">{account.email}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            account.is_active ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"
          }`}
        >
          {account.is_active ? "Active" : "Deactivated"}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`role-${account.id}`} className="mb-1 block text-xs">Role</label>
          <select
            id={`role-${account.id}`}
            value={role}
            disabled={isSelf || busy}
            onChange={(e) => setRole(e.target.value)}
            className={fieldClass}
          >
            <option value="student">Student</option>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        {role === "staff" && (
          <div>
            <label htmlFor={`office-${account.id}`} className="mb-1 block text-xs">Office</label>
            <select
              id={`office-${account.id}`}
              value={officeId}
              disabled={busy}
              onChange={(e) => setOfficeId(e.target.value)}
              className={fieldClass}
            >
              <option value="">Choose an office</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
        )}

        {changed && (
          <button
            type="button"
            disabled={busy || !canSave}
            onClick={() =>
              onSave(
                account,
                { role, office_id: role === "staff" ? Number(officeId) : null },
                `${account.full_name} is now ${role}.`
              )
            }
            className={primaryButton}
          >
            Save changes
          </button>
        )}

        {!isSelf && (
          <button type="button" disabled={busy} onClick={toggleActive} className={outlineButton}>
            {account.is_active ? "Deactivate" : "Reactivate"}
          </button>
        )}
      </div>

      {role === "staff" && officeId === "" && (
        <p className="mt-2 text-sm text-gray-700">Choose an office before saving a staff account.</p>
      )}
    </li>
  );
}

export default function AdminAccountsPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [data, setData] = useState({ offices: [], users: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "staff", office_id: "" });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const res = await getUsers({ q: search || undefined, role: roleFilter || undefined });
        setData(res.data);
      } catch (err) {
        if (!silent) {
          setError(err.response?.data?.message || "Could not load the accounts. Is the backend running?");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [search, roleFilter]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function save(account, body, successText) {
    setBusy(true);
    setMessage(null);
    try {
      await updateUser(account.id, body);
      setMessage({ type: "ok", text: `${successText} They need to log in again to see role changes.` });
      await load(true);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    setMessage(null);
    try {
      await createUser({
        ...form,
        office_id: form.role === "staff" ? Number(form.office_id) : null,
      });
      setMessage({ type: "ok", text: `${form.full_name} was added as ${form.role}.` });
      setForm({ full_name: "", email: "", password: "", role: "staff", office_id: "" });
      await load(true);
    } catch (err) {
      setFormError(err.response?.data?.message || "Could not create the account.");
    } finally {
      setBusy(false);
    }
  }

  const shell = "mx-auto w-full max-w-5xl flex-1 px-5 py-10 text-gray-900";

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Accounts and roles</h1>
      <p className="mt-2 text-gray-700">
        Create staff accounts, change roles, assign offices, and deactivate accounts.
      </p>

      <form onSubmit={create} className="mt-6 rounded-lg bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <UserPlus size={20} aria-hidden="true" /> Create a staff or admin account
        </h2>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="new-name" className="mb-1 block text-sm font-semibold">Full name</label>
            <input
              id="new-name"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Full name"
              className={`${fieldClass} w-full`}
            />
          </div>
          <div>
            <label htmlFor="new-email" className="mb-1 block text-sm font-semibold">Email</label>
            <input
              id="new-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@tup.edu.ph"
              className={`${fieldClass} w-full`}
            />
          </div>
          <div>
            <label htmlFor="new-password" className="mb-1 block text-sm font-semibold">Password</label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="At least 8 characters"
              className={`${fieldClass} w-full`}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-role" className="mb-1 block text-sm font-semibold">Role</label>
              <select
                id="new-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className={`${fieldClass} w-full`}
              >
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {form.role === "staff" && (
              <div>
                <label htmlFor="new-office" className="mb-1 block text-sm font-semibold">Office</label>
                <select
                  id="new-office"
                  required
                  value={form.office_id}
                  onChange={(e) => setForm({ ...form, office_id: e.target.value })}
                  className={`${fieldClass} w-full`}
                >
                  <option value="">Choose an office</option>
                  {data.offices.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {formError && (
          <p className="mt-4 rounded-md bg-red-100 px-3 py-2 text-sm text-red-800">{formError}</p>
        )}

        <button type="submit" disabled={busy} className={`${primaryButton} mt-4`}>
          Create account
        </button>
      </form>

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="user-search" className="mb-1 block text-sm">Search accounts</label>
          <Search size={18} aria-hidden="true" className="absolute bottom-2.5 left-3 text-gray-500" />
          <input
            id="user-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or email"
            className={`${fieldClass} w-full pl-10`}
          />
        </div>
        <div>
          <label htmlFor="user-role-filter" className="mb-1 block text-sm">Role</label>
          <select
            id="user-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={fieldClass}
          >
            <option value="">All roles</option>
            <option value="student">Students</option>
            <option value="staff">Staff</option>
            <option value="admin">Admins</option>
          </select>
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-md px-4 py-3 ${
            message.type === "ok" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {message.text}
        </p>
      )}

      {loading && <p className="mt-6">Loading...</p>}

      {error && (
        <div className="mt-6 text-red-700">
          <p>{error}</p>
          <button onClick={() => load()} className="mt-2 font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && data.users.length === 0 && (
        <p className="mt-6 rounded-lg bg-white p-5 text-gray-700 shadow-sm">
          No accounts match. Clear the search or choose "All roles".
        </p>
      )}

      {!loading && !error && data.users.length > 0 && (
        <ul className="mt-6 space-y-3">
          {data.users.map((u) => (
            <UserRow
              key={`${u.id}-${u.role}-${u.office_id}-${u.is_active}`}
              account={u}
              offices={data.offices}
              isSelf={Number(u.id) === Number(user?.id)}
              busy={busy}
              onSave={save}
            />
          ))}
        </ul>
      )}
    </main>
  );
}