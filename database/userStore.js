// Queries for people who sign in.
const db = require("./db");

// Finds the user for this Google account, or creates one on first login.
function findOrCreateGoogleUser({ googleId, email, name }) {
  const existing = db.prepare("SELECT * FROM users WHERE google_id = ?").get(googleId);

  if (existing) {
    // Keep the name and email up to date with Google
    db.prepare("UPDATE users SET email = ?, name = ? WHERE id = ?").run(email, name, existing.id);
    return { ...existing, email, name };
  }

  const isFirstUser = db.prepare("SELECT COUNT(*) AS total FROM users").get().total === 0;
  const result = db
    .prepare("INSERT INTO users (google_id, email, name, created_at) VALUES (?, ?, ?, ?)")
    .run(googleId, email, name, new Date().toISOString());
  const userId = Number(result.lastInsertRowid);

  // Notes made before login existed go to the first person who signs in.
  if (isFirstUser) {
    db.prepare("UPDATE notes SET user_id = ? WHERE user_id IS NULL").run(userId);
  }

  return { id: userId, google_id: googleId, email, name };
}

module.exports = { findOrCreateGoogleUser };
