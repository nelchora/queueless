import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncements,
  updateAnnouncement,
} from "../services/api";
import { formatDateTime } from "../utils/format";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500";
const primaryButton =
  "rounded-md bg-tup px-5 py-2 font-semibold text-white hover:bg-tup-dark disabled:opacity-50";
const outlineButton =
  "inline-flex items-center gap-1 rounded-md border border-tup px-3 py-1.5 text-sm font-semibold text-tup hover:bg-tup hover:text-white disabled:opacity-50";

const emptyForm = { title: "", content: "" };

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const res = await getAnnouncements();
      setItems(res.data);
    } catch {
      if (!silent) setError("Could not load announcements. Is the backend running?");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(item) {
    setEditingId(item.id);
    setForm({ title: item.title, content: item.content });
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (editingId) {
        await updateAnnouncement(editingId, form);
      } else {
        await createAnnouncement(form);
      }
      setMessage({ type: "ok", text: editingId ? "Announcement updated." : "Announcement posted." });
      setEditingId(null);
      setForm(emptyForm);
      await load(true);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"? Students will no longer see it.`)) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteAnnouncement(item.id);
      if (editingId === item.id) cancelEdit();
      setMessage({ type: "ok", text: "Announcement deleted." });
      await load(true);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  const shell = "mx-auto w-full max-w-4xl flex-1 px-5 py-10 text-gray-900";

  return (
    <main className={shell}>
      <h1 className="text-3xl font-bold">Announcements</h1>
      <p className="mt-2 text-gray-700">
        Post updates for students. The three newest show on the home page.
      </p>

      <form onSubmit={submit} className="mt-6 rounded-lg bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">{editingId ? "Edit announcement" : "New announcement"}</h2>

        <label htmlFor="ann-title" className="mt-4 mb-1 block text-sm font-semibold">Title</label>
        <input
          id="ann-title"
          required
          maxLength={150}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="For example: Registrar closed on Friday"
          className={inputClass}
        />

        <label htmlFor="ann-content" className="mt-4 mb-1 block text-sm font-semibold">Text</label>
        <textarea
          id="ann-content"
          required
          rows={4}
          maxLength={2000}
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          placeholder="Write the announcement students should read"
          className={inputClass}
        />

        {message && (
          <p
            role="status"
            className={`mt-4 rounded-md px-3 py-2 text-sm ${
              message.type === "ok" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Saving..." : editingId ? "Save changes" : "Post announcement"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              disabled={busy}
              className="rounded-md border border-gray-400 px-5 py-2 font-semibold text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="mt-10" aria-labelledby="posted-title">
        <h2 id="posted-title" className="mb-3 text-2xl font-bold">Posted announcements</h2>

        {loading && <p>Loading...</p>}

        {error && (
          <div className="text-red-700">
            <p>{error}</p>
            <button onClick={() => load()} className="mt-2 font-semibold underline">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <p className="rounded-lg bg-white p-5 text-gray-700 shadow-sm">
            Nothing posted yet. Use the form above to post the first announcement.
          </p>
        )}

        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="rounded-lg border-l-4 border-tup bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{a.title}</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-gray-700">{a.content}</p>
                  <p className="mt-2 text-xs text-gray-600">Posted {formatDateTime(a.created_at)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => startEdit(a)} className={outlineButton}>
                    <Pencil size={14} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" disabled={busy} onClick={() => remove(a)} className={outlineButton}>
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}