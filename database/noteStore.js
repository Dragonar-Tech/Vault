// All note queries live here. Every query is limited to one user's notes.
const { db } = require("./db");

const TRASH_DAYS = 30;

// SQLite stores true/false as 1/0, so convert it back for the app.
function toNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    tags: row.tags || "",
    pinned: Number(row.pinned) === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at || null,
  };
}

// Notes that have been in the trash for 30 days are removed for good.
async function purgeOldTrash(userId) {
  const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db.execute({
    sql: "DELETE FROM notes WHERE user_id = ? AND deleted_at IS NOT NULL AND deleted_at < ?",
    args: [userId, cutoff],
  });
}

// Returns a user's notes (or their trash), optionally filtered by search text and category.
async function findAll(userId, { search = "", category = "", trash = false } = {}) {
  if (trash) await purgeOldTrash(userId);

  const result = await db.execute({
    sql: `SELECT * FROM notes
          WHERE user_id = ?
            AND deleted_at IS ${trash ? "NOT NULL" : "NULL"}
            AND (? = ''
                 OR instr(lower(title), lower(?)) > 0
                 OR instr(lower(content), lower(?)) > 0
                 OR instr(lower(tags), lower(?)) > 0)
            AND (? = '' OR category = ?)
          ORDER BY ${trash ? "deleted_at DESC" : "pinned DESC, updated_at DESC, id DESC"}`,
    args: [userId, search, search, search, search, category, category],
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
    sql: `SELECT DISTINCT category FROM notes
          WHERE user_id = ? AND category <> '' AND deleted_at IS NULL
          ORDER BY category`,
    args: [userId],
  });
  return result.rows.map((row) => row.category);
}

async function create(userId, { title, content, category, tags, pinned }) {
  const now = new Date().toISOString();
  const result = await db.execute({
    sql: `INSERT INTO notes (user_id, title, content, category, tags, pinned, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [userId, title, content, category, tags, Number(pinned), now, now],
  });
  return findById(userId, Number(result.lastInsertRowid));
}

// Returns the updated note, or null if this user has no note with that id.
async function update(userId, id, { title, content, category, tags, pinned }) {
  const now = new Date().toISOString();
  await db.execute({
    sql: `UPDATE notes
          SET title = ?, content = ?, category = ?, tags = ?, pinned = ?, updated_at = ?
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    args: [title, content, category, tags, Number(pinned), now, id, userId],
  });
  return findById(userId, id);
}

// Moves a note to the trash. Returns true if a note was moved.
async function remove(userId, id) {
  const result = await db.execute({
    sql: "UPDATE notes SET deleted_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
    args: [new Date().toISOString(), id, userId],
  });
  return result.rowsAffected > 0;
}

// Takes a note out of the trash. Returns true if a note was restored.
async function restore(userId, id) {
  const result = await db.execute({
    sql: "UPDATE notes SET deleted_at = NULL WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL",
    args: [id, userId],
  });
  return result.rowsAffected > 0;
}

// Deletes a note for good. Only works on notes that are already in the trash.
async function destroy(userId, id) {
  const result = await db.execute({
    sql: "DELETE FROM notes WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL",
    args: [id, userId],
  });
  return result.rowsAffected > 0;
}

module.exports = { findAll, findById, findCategories, create, update, remove, restore, destroy };
