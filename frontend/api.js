// All communication with the backend happens in this file.
async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  // Not logged in (or the session ended): go to the login page
  if (response.status === 401) {
    window.location.href = "/login";
    throw new Error("Please log in");
  }

  // 204 means "success, nothing to send back"
  if (response.status === 204) return null;

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

const api = {
  getMe() {
    return request("/auth/me");
  },
  logout() {
    return request("/auth/logout", { method: "POST" });
  },
  getNotes(search, trash = false) {
    const query = new URLSearchParams({ search });
    if (trash) query.set("trash", "1");
    return request(`/api/notes?${query}`);
  },
  getCategories() {
    return request("/api/notes/categories");
  },
  createNote(note) {
    return request("/api/notes", { method: "POST", body: JSON.stringify(note) });
  },
  updateNote(id, note) {
    return request(`/api/notes/${id}`, { method: "PUT", body: JSON.stringify(note) });
  },
  // Moves the note to the trash
  deleteNote(id) {
    return request(`/api/notes/${id}`, { method: "DELETE" });
  },
  restoreNote(id) {
    return request(`/api/notes/${id}/restore`, { method: "POST" });
  },
  // Deletes a note from the trash for good
  purgeNote(id) {
    return request(`/api/notes/${id}/permanent`, { method: "DELETE" });
  },
};
