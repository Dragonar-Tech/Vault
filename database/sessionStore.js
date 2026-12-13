// Queries for login sessions. The browser keeps a random token in a cookie;
// the database keeps only its hash, so a leaked database cannot be used to log in.
const crypto = require("node:crypto");
const { db } = require("./db");

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

function hash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Starts a session and returns the token to put in the cookie.
async function create(userId) {
  const now = new Date();
  await db.execute({
    sql: "DELETE FROM sessions WHERE expires_at < ?",
    args: [now.toISOString()],
  });

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(now.getTime() + SESSION_MS).toISOString();
  await db.execute({
    sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    args: [hash(token), userId, expiresAt],
  });

  return token;
}

// Returns the logged-in user for this token, or null.
// Returns the logged-in user for this token, or null.
async function findUser(token) {
  const result = await db.execute({
    sql: `SELECT users.id, users.email, users.name, users.google_id
          FROM sessions JOIN users ON users.id = sessions.user_id
          WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    args: [hash(token), new Date().toISOString()],
  });
  const row = result.rows[0];
  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    isGuest: String(row.google_id).startsWith("guest-"),
  };
}

async function remove(token) {
  await db.execute({
    sql: "DELETE FROM sessions WHERE token_hash = ?",
    args: [hash(token)],
  });
}

module.exports = { create, findUser, remove, SESSION_MS };
