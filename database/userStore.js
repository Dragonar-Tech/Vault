// Queries for people who sign in.
const { db } = require("./db");

// Finds the user for this Google account, or creates one on first login.
async function findOrCreateGoogleUser({ googleId, email, name }) {
  const found = await db.execute({
    sql: "SELECT * FROM users WHERE google_id = ?",
    args: [googleId],
  });
  const existing = found.rows[0];

  if (existing) {
    // Keep the name and email up to date with Google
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

  // Notes made before login existed go to the first person who signs in.
  if (isFirstUser) {
    await db.execute({
      sql: "UPDATE notes SET user_id = ? WHERE user_id IS NULL",
      args: [userId],
    });
  }

  return { id: userId, google_id: googleId, email, name };
}

module.exports = { findOrCreateGoogleUser };
