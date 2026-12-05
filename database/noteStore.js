// All note queries live here. Every query is limited to one user's notes.
const db = require("./db");

// SQLite stores true/false as 1/0, so convert it back for the app.
function toNote(row) {
  if (!row) return null;
  const { user_id, ...note } = row;
  return { ...note, pinned: row.pinned === 1 };
}

// Returns a user's notes, optionally filtered by search text and category.
function findAll(userId, { search = "", category = "" } = {}) {
  const rows = db
    .prepare(
      `SELECT * FROM notes
       WHERE user_id = :userId
         AND (:search = ''
              OR instr(lower(title), lower(:search)) > 0
              OR instr(lower(content), lower(:search)) > 0)
         AND (:category = '' OR category = :category)
       ORDER BY pinned DESC, updated_at DESC, id DESC`
    )
    .all({ userId, search, category });

  return rows.map(toNote);
}

function findById(userId, id) {
  return toNote(db.prepare("SELECT * FROM notes WHERE id = ? AND user_id = ?").get(id, userId));
}

function findCategories(userId) {
  return db
    .prepare(
      "SELECT DISTINCT category FROM notes WHERE user_id = ? AND category <> '' ORDER BY category"
    )
    .all(userId)
    .map((row) => row.category);
}

function create(userId, { title, content, category, pinned }) {
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO notes (user_id, title, content, category, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, title, content, category, Number(pinned), now, now);

  return findById(userId, result.lastInsertRowid);
}

// Returns the updated note, or null if this user has no note with that id.
function update(userId, id, { title, content, category, pinned }) {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE notes
     SET title = ?, content = ?, category = ?, pinned = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(title, content, category, Number(pinned), now, id, userId);

  return findById(userId, id);
}

// Returns true if a note was deleted.
function remove(userId, id) {
  return db.prepare("DELETE FROM notes WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}

module.exports = { findAll, findById, findCategories, create, update, remove };
