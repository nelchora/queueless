import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("queueless_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const toArray = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
};

export const getServices = () => api.get("/services");
export const registerUser = (data) => api.post("/auth/register", data);
export const loginUser = (data) => api.post("/auth/login", data);

export const getSlots = (serviceId) =>
  api.get("/slots", { params: { service_id: serviceId } });
export const bookAppointment = (data) => api.post("/appointments", data);
export const getMyAppointments = () => api.get("/appointments/my");
export const cancelAppointment = (id) => api.patch(`/appointments/${id}/cancel`);

export const getStaffQueue = (params) => api.get("/staff/queue", { params });
export const callNextStudent = (data) => api.post("/staff/call-next", data);
export const updateAppointmentStatus = (id, status) =>
  api.patch(`/staff/appointments/${id}/status`, { status });
export const addWalkIn = (data) => api.post("/staff/walk-ins", data);

export const createRequest = (data) => api.post("/requests", data);
export const getMyRequests = () => api.get("/requests/my");
export const getStaffRequests = (params) => api.get("/staff/requests", { params });
export const updateStaffRequest = (id, data) => api.patch(`/staff/requests/${id}`, data);

export const getAnnouncements = () => api.get("/announcements");
export const createAnnouncement = (data) => api.post("/admin/announcements", data);
export const updateAnnouncement = (id, data) => api.put(`/admin/announcements/${id}`, data);
export const deleteAnnouncement = (id) => api.delete(`/admin/announcements/${id}`);

export const getUsers = (params) => api.get("/admin/users", { params });
export const createUser = (data) => api.post("/admin/users", data);
export const updateUser = (id, data) => api.patch(`/admin/users/${id}`, data);

export const rateAppointment = (data) => api.post("/ratings", data);
export const getStaffRatings = (params) => api.get("/staff/ratings", { params });

export const getAdminFaqs = () => api.get("/admin/faqs");
export const createFaq = (data) => api.post("/admin/faqs", data);
export const updateFaq = (id, data) => api.put(`/admin/faqs/${id}`, data);
export const deleteFaq = (id) => api.delete(`/admin/faqs/${id}`);

export const getProfile = () => api.get("/profile");
export const updateProfile = (data) => api.put("/profile", data);

export async function fetchNextAppointment() {
  try {
    const res = await api.get("/appointments/my");
    const list = toArray(res.data, "appointments");
    const active = list.filter((a) =>
      ["booked", "pending", "confirmed", "called", "serving"].includes(
        String(a.status || "booked").toLowerCase()
      )
    );
    active.sort(
      (a, b) =>
        new Date(a.appointment_date || a.date || 0) -
        new Date(b.appointment_date || b.date || 0)
    );
    return active[0] || null;
  } catch {
    return null;
  }
}

export async function fetchAnnouncements() {
  try {
    const res = await api.get("/announcements");
    return toArray(res.data, "announcements").slice(0, 3);
  } catch {
    return [];
  }
}

export default api;