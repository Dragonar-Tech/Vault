// All note queries live here. Every query is limited to one user's notes.
const { db } = require("./db");

// SQLite stores true/false as 1/0, so convert it back for the app.
function toNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    pinned: Number(row.pinned) === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// Returns a user's notes, optionally filtered by search text and category.
async function findAll(userId, { search = "", category = "" } = {}) {
  const result = await db.execute({
    sql: `SELECT * FROM notes
          WHERE user_id = ?
            AND (? = ''
                 OR instr(lower(title), lower(?)) > 0
                 OR instr(lower(content), lower(?)) > 0)
            AND (? = '' OR category = ?)
          ORDER BY pinned DESC, updated_at DESC, id DESC`,
    args: [userId, search, search, search, category, category],
  });
  return result.rows.map(toNote);
}

async function findById(userId, id) {
  const result = await db.execute({
    sql: "SELECT * FROM notes WHERE id = ? AND user_id = ?",
    args: [id, userId],
  });
  return toNote(result.rows[0]);
}

async function findCategories(userId) {
  const result = await db.execute({
    sql: "SELECT DISTINCT category FROM notes WHERE user_id = ? AND category <> '' ORDER BY category",
    args: [userId],
  });
  return result.rows.map((row) => row.category);
}

async function create(userId, { title, content, category, pinned }) {
  const now = new Date().toISOString();
  const result = await db.execute({
    sql: `INSERT INTO notes (user_id, title, content, category, pinned, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [userId, title, content, category, Number(pinned), now, now],
  });
  return findById(userId, Number(result.lastInsertRowid));
}

// Returns the updated note, or null if this user has no note with that id.
async function update(userId, id, { title, content, category, pinned }) {
  const now = new Date().toISOString();
  await db.execute({
    sql: `UPDATE notes
          SET title = ?, content = ?, category = ?, pinned = ?, updated_at = ?
          WHERE id = ? AND user_id = ?`,
    args: [title, content, category, Number(pinned), now, id, userId],
  });
  return findById(userId, id);
}

// Returns true if a note was deleted.
async function remove(userId, id) {
  const result = await db.execute({
    sql: "DELETE FROM notes WHERE id = ? AND user_id = ?",
    args: [id, userId],
  });
  return result.rowsAffected > 0;
}

module.exports = { findAll, findById, findCategories, create, update, remove };
