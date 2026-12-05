// Queries for login sessions. The browser keeps a random token in a cookie;
// the database keeps only its hash, so a leaked database cannot be used to log in.
const crypto = require("node:crypto");
const db = require("./db");

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

function hash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Starts a session and returns the token to put in the cookie.
function create(userId) {
  const now = new Date();
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now.toISOString());

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(now.getTime() + SESSION_MS).toISOString();
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hash(token), userId, expiresAt);

  return token;
}

// Returns the logged-in user for this token, or null.
function findUser(token) {
  return (
    db
      .prepare(
        `SELECT users.id, users.email, users.name
         FROM sessions JOIN users ON users.id = sessions.user_id
         WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
      )
      .get(hash(token), new Date().toISOString()) || null
  );
}

function remove(token) {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
}

module.exports = { create, findUser, remove, SESSION_MS };
