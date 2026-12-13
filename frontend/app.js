// Controls what the user sees and reacts to clicks and typing.
const elements = {
  guestNotice: document.getElementById("guest-notice"),
  form: document.getElementById("note-form"),
  title: document.getElementById("title-input"),
  content: document.getElementById("content-input"),
  category: document.getElementById("category-input"),
  tags: document.getElementById("tags-input"),
  pinned: document.getElementById("pinned-input"),
  pinLabel: document.getElementById("pin-label"),
  search: document.getElementById("search-input"),
  sort: document.getElementById("sort-select"),
  tagFilter: document.getElementById("tag-filter"),
  categoryOptions: document.getElementById("category-options"),
  breadcrumb: document.getElementById("breadcrumb"),
  counts: document.getElementById("counts"),
  list: document.getElementById("note-list"),
  preview: document.getElementById("preview"),
  backlinks: document.getElementById("backlinks"),
  previewButton: document.getElementById("preview-button"),
  exportButton: document.getElementById("export-button"),
  restoreButton: document.getElementById("restore-button"),
  purgeButton: document.getElementById("purge-button"),
  saveButton: document.getElementById("save-button"),
  newButton: document.getElementById("new-button"),
  trashButton: document.getElementById("trash-button"),
  deleteButton: document.getElementById("delete-button"),
  status: document.getElementById("status"),
  userBadge: document.getElementById("user-badge"),
  logoutButton: document.getElementById("logout-button"),
};

const AUTOSAVE_DELAY = 2000; // milliseconds after the last keystroke

const state = {
  notes: [], // the notes shown in the sidebar (matches the search, or the trash)
  allNotes: [], // every normal note, used for [[links]] and backlinks
  selectedId: null, // null means we are writing a new note
  hasUnsavedChanges: false,
  latestRequest: 0,
  closedFolders: new Set(),
  activeTag: "", // tag chosen in the sidebar filter, "" means all notes
  previewing: false,
  viewingTrash: false,
  autosaveTimer: null,
};

// ---------- Helpers ----------

// Tags are stored as "study,ideas"; this turns them into a list.
function noteTags(note) {
  return note.tags ? note.tags.split(",") : [];
}

function readForm() {
  return {
    title: elements.title.value,
    content: elements.content.value,
    category: elements.category.value,
    tags: elements.tags.value,
    pinned: elements.pinned.checked,
  };
}

// Returns a sorted copy of the notes, using the sort menu.
function sortNotes(notes) {
  const sorted = [...notes];
  const mode = elements.sort.value;

  if (mode === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
  else if (mode === "newest") sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
  else if (mode === "oldest") sorted.sort((a, b) => a.created_at.localeCompare(b.created_at));
  else sorted.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  return sorted;
}

function findNoteByTitle(title) {
  const wanted = title.trim().toLowerCase();
  return state.allNotes.find((note) => note.title.trim().toLowerCase() === wanted);
}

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

// Clickable tag chips above the note list. Click one to filter, click again to clear.
function renderTagFilter() {
  const tags = new Set();
  for (const note of state.notes) noteTags(note).forEach((tag) => tags.add(tag));
  if (state.activeTag) tags.add(state.activeTag); // keep it visible so it can be cleared

  const chips = [...tags].sort().map((tag) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tag-chip";
    chip.classList.toggle("active", tag === state.activeTag);
    chip.textContent = `#${tag}`;
    chip.addEventListener("click", () => {
      state.activeTag = state.activeTag === tag ? "" : tag;
      renderList();
    });
    return chip;
  });
  elements.tagFilter.replaceChildren(...chips);
}

function renderList() {
  renderTagFilter();

  const visible = sortNotes(
    state.notes.filter((note) => !state.activeTag || noteTags(note).includes(state.activeTag))
  );

  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = state.viewingTrash ? "Trash is empty." : "No notes found.";
    elements.list.replaceChildren(empty);
    return;
  }

  // The trash is a plain list; normal notes are grouped into folders
  if (state.viewingTrash) {
    elements.list.replaceChildren(...visible.map(createNoteItem));
    return;
  }

  const pinned = visible.filter((note) => note.pinned);
  const others = visible.filter((note) => !note.pinned);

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

// Shows "Linked from: ..." with the notes that contain [[this note's title]]
function renderBacklinks() {
  const title = elements.title.value.trim().toLowerCase();
  const linked =
    title && !state.viewingTrash
      ? state.allNotes.filter(
          (note) => note.id !== state.selectedId && note.content.toLowerCase().includes(`[[${title}]]`)
        )
      : [];

  elements.backlinks.hidden = linked.length === 0;

  const label = document.createElement("span");
  label.textContent = "Linked from:";
  const buttons = linked.map((note) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "backlink";
    button.textContent = note.title;
    button.addEventListener("click", () => openNote(note));
    return button;
  });
  elements.backlinks.replaceChildren(label, ...buttons);
}

// Shows the right buttons for normal notes or for the trash
function updateEditorMode() {
  const inTrash = state.viewingTrash;
  const hasNote = state.selectedId !== null;

  elements.saveButton.hidden = inTrash;
  elements.previewButton.hidden = inTrash;
  elements.exportButton.hidden = inTrash;
  elements.pinLabel.hidden = inTrash;
  elements.deleteButton.hidden = inTrash || !hasNote;
  elements.restoreButton.hidden = !(inTrash && hasNote);
  elements.purgeButton.hidden = !(inTrash && hasNote);

  // Notes in the trash can be read but not edited
  for (const field of [elements.title, elements.content, elements.category, elements.tags]) {
    field.readOnly = inTrash;
  }
}

function fillForm(note) {
  clearTimeout(state.autosaveTimer); // a pending autosave belongs to the old note
  state.selectedId = note ? note.id : null;
  state.hasUnsavedChanges = false;

  elements.title.value = note ? note.title : "";
  elements.content.value = note ? note.content : "";
  elements.category.value = note ? note.category : "";
  elements.tags.value = note ? noteTags(note).join(", ") : "";
  elements.pinned.checked = note ? note.pinned : false;

  updateEditorMode();
  showStatus("");
  renderEditorInfo();
  renderList();
  renderBacklinks();
  if (state.previewing) renderPreview();
}

// ---------- Markdown preview and [[wiki links]] ----------

// Makes a note title safe to put inside a link address
function encodeWikiName(name) {
  return encodeURIComponent(name).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function wikiName(link) {
  return decodeURIComponent(link.getAttribute("href").slice("#wiki:".length));
}

function renderPreview() {
  // [[Title]] becomes a normal markdown link that our click handler recognizes
  const markdown = elements.content.value.replace(
    /\[\[([^\[\]\n]+)\]\]/g,
    (match, name) => `[${name.trim()}](#wiki:${encodeWikiName(name.trim())})`
  );

  // DOMPurify removes anything dangerous (like scripts) before the HTML is shown
  elements.preview.innerHTML = DOMPurify.sanitize(marked.parse(markdown));

  for (const link of elements.preview.querySelectorAll('a[href^="#wiki:"]')) {
    link.classList.add("wiki-link");
    link.classList.toggle("missing", !findNoteByTitle(wikiName(link)));
  }
}

function setPreview(on) {
  state.previewing = on;
  elements.preview.hidden = !on;
  elements.content.hidden = on;
  elements.previewButton.textContent = on ? "Edit" : "Preview";
  if (on) renderPreview();
}

function togglePreview() {
  if (state.viewingTrash) return;
  if (typeof marked === "undefined" || typeof DOMPurify === "undefined") {
    showStatus("Preview needs an internet connection (markdown library did not load)", true);
    return;
  }
  setPreview(!state.previewing);
}

// Clicking a [[link]] opens that note, or offers to create it
function openWikiLink(name) {
  const note = findNoteByTitle(name);
  if (note) return openNote(note);

  if (!canLeaveNote()) return;
  if (!confirm(`No note called "${name}". Create it?`)) return;

  fillForm(null);
  setPreview(false);
  elements.title.value = name;
  state.hasUnsavedChanges = true;
  renderEditorInfo();
  elements.content.focus();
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
  const search = elements.search.value.trim();
  const notes = await api.getNotes(search, state.viewingTrash);

  // Ignore an old reply that arrives after a newer one
  if (requestNumber !== state.latestRequest) return;

  state.notes = notes;
  if (!state.viewingTrash && search === "") state.allNotes = notes;
  renderList();
}

async function refresh() {
  renderCategories(await api.getCategories());
  await loadNotes();

  // While searching, the list is partial, so get every note for links and backlinks
  if (!state.viewingTrash && elements.search.value.trim() !== "") {
    state.allNotes = await api.getNotes("");
  }
  renderBacklinks();
}

async function saveNote(event) {
  event.preventDefault();
  if (state.viewingTrash) return;
  const data = readForm();

  const saved = state.selectedId
    ? await api.updateNote(state.selectedId, data)
    : await api.createNote(data);

  fillForm(saved);
  await refresh();
  showStatus("Saved");
}

// Saves quietly in the background. It never rewrites the form, so typing is not interrupted.
// Only existing notes are autosaved; a new note needs one manual Save first.
async function autosave() {
  if (state.viewingTrash || !state.selectedId || !state.hasUnsavedChanges) return;
  if (!elements.title.value.trim()) return;

  const id = state.selectedId;
  const data = readForm();
  showStatus("Saving...");
  await api.updateNote(id, data);

  // Only mark as saved if nothing changed while the request was running
  const unchanged = state.selectedId === id && JSON.stringify(readForm()) === JSON.stringify(data);
  state.hasUnsavedChanges = state.selectedId === id && !unchanged;
  showStatus(unchanged ? "Saved" : "Unsaved changes");
  await refresh();
}

function scheduleAutosave() {
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(handleErrors(autosave), AUTOSAVE_DELAY);
}

// Delete moves the note to the trash, so no confirmation is needed
async function deleteNote() {
  await api.deleteNote(state.selectedId);
  fillForm(null);
  await refresh();
  showStatus("Moved to trash");
}

async function restoreNote() {
  await api.restoreNote(state.selectedId);
  fillForm(null);
  await refresh();
  showStatus("Restored");
}

async function purgeNote() {
  if (!confirm("Delete this note forever? This cannot be undone.")) return;

  await api.purgeNote(state.selectedId);
  fillForm(null);
  await refresh();
  showStatus("Deleted forever");
}

// Switches between your notes and the trash
async function setTrashView(on) {
  if (state.viewingTrash === on || !canLeaveNote()) return;

  state.viewingTrash = on;
  elements.trashButton.classList.toggle("active", on);
  setPreview(false);
  fillForm(null);
  await refresh();
  if (on) showStatus("Notes in the trash are deleted forever after 30 days");
}

// Downloads the open note as a .md file
function exportNote() {
  const title = elements.title.value.trim();
  if (!title) return showStatus("Give the note a title before exporting", true);

  const text = `# ${title}\n\n${elements.content.value}\n`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));

  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replace(/[\\/:*?"<>|]/g, "").trim() || "note"}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function showUser() {
  const user = await api.getMe();
  const name = user.name || user.email;
  elements.userBadge.textContent = name.charAt(0).toUpperCase();
  elements.userBadge.title = user.isGuest
    ? "Guest (notes are deleted after 7 days)"
    : `${user.name} (${user.email})`;
  elements.guestNotice.hidden = !user.isGuest;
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
elements.restoreButton.addEventListener("click", handleErrors(restoreNote));
elements.purgeButton.addEventListener("click", handleErrors(purgeNote));
elements.logoutButton.addEventListener("click", handleErrors(logout));
elements.trashButton.addEventListener("click", handleErrors(() => setTrashView(!state.viewingTrash)));
elements.search.addEventListener("input", handleErrors(loadNotes));
elements.sort.addEventListener("change", renderList);
elements.previewButton.addEventListener("click", togglePreview);
elements.exportButton.addEventListener("click", exportNote);

// Clicks on [[links]] inside the preview
elements.preview.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#wiki:"]');
  if (!link) return;
  event.preventDefault();
  openWikiLink(wikiName(link));
});

elements.form.addEventListener("input", () => {
  state.hasUnsavedChanges = true;
  showStatus("Unsaved changes");
  renderEditorInfo();
  scheduleAutosave();
});

elements.newButton.addEventListener("click", handleErrors(async () => {
  if (state.viewingTrash) await setTrashView(false);
  if (state.viewingTrash || !canLeaveNote()) return; // still in the trash means the user said no
  fillForm(null);
  setPreview(false); // a new note starts in edit mode
  elements.title.focus();
}));

// Keyboard shortcuts
// Ctrl+S save, Ctrl+K search, Alt+N new note, Alt+P toggle preview
document.addEventListener("keydown", (event) => {
  const ctrl = event.ctrlKey || event.metaKey;

  if (ctrl && event.key.toLowerCase() === "s") {
    event.preventDefault();
    elements.form.requestSubmit();
  } else if (ctrl && event.key.toLowerCase() === "k") {
    event.preventDefault();
    elements.search.focus();
    elements.search.select();
  } else if (event.altKey && event.code === "KeyN") {
    event.preventDefault();
    elements.newButton.click();
  } else if (event.altKey && event.code === "KeyP") {
    event.preventDefault();
    elements.previewButton.click();
  }
});

// Warn before closing the tab with unsaved work
window.addEventListener("beforeunload", (event) => {
  if (state.hasUnsavedChanges) event.preventDefault();
});

fillForm(null);
handleErrors(showUser)();
handleErrors(refresh)();
