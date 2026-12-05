// Controls what the user sees and reacts to clicks and typing.
const elements = {
  form: document.getElementById("note-form"),
  title: document.getElementById("title-input"),
  content: document.getElementById("content-input"),
  category: document.getElementById("category-input"),
  pinned: document.getElementById("pinned-input"),
  search: document.getElementById("search-input"),
  categoryOptions: document.getElementById("category-options"),
  breadcrumb: document.getElementById("breadcrumb"),
  counts: document.getElementById("counts"),
  list: document.getElementById("note-list"),
  newButton: document.getElementById("new-button"),
  deleteButton: document.getElementById("delete-button"),
  status: document.getElementById("status"),
  userBadge: document.getElementById("user-badge"),
  logoutButton: document.getElementById("logout-button"),
};

const state = {
  notes: [],
  selectedId: null, // null means we are writing a new note
  hasUnsavedChanges: false,
  latestRequest: 0,
  closedFolders: new Set(),
};

// ---------- Display ----------

function showStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("error", isError);
}

function createNoteItem(note) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "note-item";
  button.classList.toggle("active", note.id === state.selectedId);

  // textContent (not innerHTML) stops note text from running as code
  button.textContent = note.title;
  button.title = `Edited ${new Date(note.updated_at).toLocaleString()}`;
  button.addEventListener("click", () => openNote(note));
  return button;
}

// A folder is a <details> element, so it can open and close by itself
function createFolder(name, notes) {
  const folder = document.createElement("details");
  folder.className = "folder";
  // While searching, keep every folder open so matches are visible
  folder.open = elements.search.value !== "" || !state.closedFolders.has(name);

  const heading = document.createElement("summary");
  heading.textContent = name;
  heading.addEventListener("click", () => {
    // This runs before the folder changes, so "open" means it is about to close
    if (folder.open) state.closedFolders.add(name);
    else state.closedFolders.delete(name);
  });

  const body = document.createElement("div");
  body.className = "folder-notes";
  body.append(...notes.map(createNoteItem));

  folder.append(heading, body);
  return folder;
}

function renderList() {
  if (state.notes.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No notes found.";
    elements.list.replaceChildren(empty);
    return;
  }

  const pinned = state.notes.filter((note) => note.pinned);
  const others = state.notes.filter((note) => !note.pinned);

  // Group notes by folder name
  const folders = new Map();
  const loose = [];
  for (const note of others) {
    if (!note.category) {
      loose.push(note);
      continue;
    }
    if (!folders.has(note.category)) folders.set(note.category, []);
    folders.get(note.category).push(note);
  }

  const names = [...folders.keys()].sort((a, b) => a.localeCompare(b));
  const items = names.map((name) => createFolder(name, folders.get(name)));

  if (pinned.length > 0) items.unshift(createFolder("Pinned", pinned));
  elements.list.replaceChildren(...items, ...loose.map(createNoteItem));
}

// Folder suggestions shown while typing in the "Folder" field
function renderCategories(categories) {
  elements.categoryOptions.replaceChildren(...categories.map((name) => new Option(name)));
}

// Updates the path at the top and the counts at the bottom
function renderEditorInfo() {
  const title = elements.title.value.trim() || "Untitled";
  const folder = elements.category.value.trim();
  elements.breadcrumb.textContent = folder ? `${folder} / ${title}` : title;

  const text = elements.content.value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  elements.counts.textContent = `${words} words, ${text.length} characters`;
}

function fillForm(note) {
  state.selectedId = note ? note.id : null;
  state.hasUnsavedChanges = false;

  elements.title.value = note ? note.title : "";
  elements.content.value = note ? note.content : "";
  elements.category.value = note ? note.category : "";
  elements.pinned.checked = note ? note.pinned : false;
  elements.deleteButton.hidden = !note;

  showStatus("");
  renderEditorInfo();
  renderList();
}

// ---------- Actions ----------

function canLeaveNote() {
  return !state.hasUnsavedChanges || confirm("Discard unsaved changes?");
}

function openNote(note) {
  if (canLeaveNote()) fillForm(note);
}

async function loadNotes() {
  const requestNumber = ++state.latestRequest;
  const notes = await api.getNotes(elements.search.value.trim());

  // Ignore an old reply that arrives after a newer one
  if (requestNumber !== state.latestRequest) return;

  state.notes = notes;
  renderList();
}

async function refresh() {
  renderCategories(await api.getCategories());
  await loadNotes();
}

async function saveNote(event) {
  event.preventDefault();

  const data = {
    title: elements.title.value,
    content: elements.content.value,
    category: elements.category.value,
    pinned: elements.pinned.checked,
  };

  const saved = state.selectedId
    ? await api.updateNote(state.selectedId, data)
    : await api.createNote(data);

  fillForm(saved);
  await refresh();
  showStatus("Saved");
}

async function deleteNote() {
  if (!confirm("Delete this note permanently?")) return;

  await api.deleteNote(state.selectedId);
  fillForm(null);
  await refresh();
  showStatus("Deleted");
}

// Shows the first letter of the account name; hover to see the full name and email
async function showUser() {
  const user = await api.getMe();
  elements.userBadge.textContent = (user.name || user.email).charAt(0).toUpperCase();
  elements.userBadge.title = `${user.name} (${user.email})`;
}

async function logout() {
  if (!canLeaveNote()) return;
  state.hasUnsavedChanges = false; // already confirmed, so skip the browser warning
  await api.logout();
  window.location.href = "/login";
}

// Runs an action and shows any error to the user
function handleErrors(action) {
  return async (event) => {
    try {
      await action(event);
    } catch (error) {
      showStatus(error.message, true);
    }
  };
}

// ---------- Events ----------

elements.form.addEventListener("submit", handleErrors(saveNote));
elements.deleteButton.addEventListener("click", handleErrors(deleteNote));
elements.logoutButton.addEventListener("click", handleErrors(logout));
elements.search.addEventListener("input", handleErrors(loadNotes));

elements.form.addEventListener("input", () => {
  state.hasUnsavedChanges = true;
  showStatus("Unsaved changes");
  renderEditorInfo();
});

elements.newButton.addEventListener("click", () => {
  if (!canLeaveNote()) return;
  fillForm(null);
  elements.title.focus();
});

// Ctrl+S (or Cmd+S) saves the note
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    elements.form.requestSubmit();
  }
});

// Warn before closing the tab with unsaved work
window.addEventListener("beforeunload", (event) => {
  if (state.hasUnsavedChanges) event.preventDefault();
});

fillForm(null);
handleErrors(showUser)();
handleErrors(refresh)();
