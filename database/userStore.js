const crypto = require("node:crypto");
const { db } = require("./db");

const GUEST_DAYS = 7;
const GUEST_MS = GUEST_DAYS * 24 * 60 * 60 * 1000;

async function findOrCreateGoogleUser({ googleId, email, name }) {
  const found = await db.execute({
    sql: "SELECT * FROM users WHERE google_id = ?",
    args: [googleId],
  });
  const existing = found.rows[0];

  if (existing) {
    await db.execute({
      sql: "UPDATE users SET email = ?, name = ? WHERE id = ?",
      args: [email, name, existing.id],
    });
    return { id: existing.id, google_id: googleId, email, name };
  }

  const count = await db.execute("SELECT COUNT(*) AS total FROM users");
  const isFirstUser = Number(count.rows[0].total) === 0;

  const result = await db.execute({
    sql: "INSERT INTO users (google_id, email, name, created_at) VALUES (?, ?, ?, ?)",
    args: [googleId, email, name, new Date().toISOString()],
  });
  const userId = Number(result.lastInsertRowid);

  if (isFirstUser) {
    await db.execute({
      sql: "UPDATE notes SET user_id = ? WHERE user_id IS NULL",
      args: [userId],
    });
  }

  return { id: userId, google_id: googleId, email, name };
}

async function deleteOldGuests() {
  const cutoff = new Date(Date.now() - GUEST_MS).toISOString();
  const oldGuests = "SELECT id FROM users WHERE google_id LIKE 'guest-%' AND created_at < ?";

  await db.batch(
    [
      { sql: `DELETE FROM notes WHERE user_id IN (${oldGuests})`, args: [cutoff] },
      { sql: `DELETE FROM sessions WHERE user_id IN (${oldGuests})`, args: [cutoff] },
      { sql: "DELETE FROM users WHERE google_id LIKE 'guest-%' AND created_at < ?", args: [cutoff] },
    ],
    "write"
  );
}

async function createGuest() {
  await deleteOldGuests();

  const googleId = `guest-${crypto.randomBytes(8).toString("hex")}`;
  const result = await db.execute({
    sql: "INSERT INTO users (google_id, email, name, created_at) VALUES (?, ?, ?, ?)",
    args: [googleId, "", "Guest", new Date().toISOString()],
  });

  return { id: Number(result.lastInsertRowid), google_id: googleId, email: "", name: "Guest" };
}

module.exports = { findOrCreateGoogleUser, createGuest, GUEST_MS };
