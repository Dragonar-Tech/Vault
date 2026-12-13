// Works out who is logged in, using the session cookie.
const config = require("../config");
const sessionStore = require("../../database/sessionStore");

const SESSION_COOKIE = "vault_session";

// Settings shared by every cookie Vault sets.
const cookieOptions = {
  httpOnly: true, // JavaScript on the page cannot read it
  sameSite: "lax", // not sent with requests from other websites
  secure: config.baseUrl.startsWith("https"),
};

function readCookie(req, name) {
  for (const part of (req.headers.cookie || "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

// Returns the logged-in user, or null.
// Returns the logged-in user, or null.
async function getUser(req) {
  const token = readCookie(req, SESSION_COOKIE);
  return token ? await sessionStore.findUser(token) : null;
}

// Put this before any route that needs a logged-in user.
async function requireLogin(req, res, next) {
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: "Please log in" });
  req.user = user;
  next();
}
module.exports = { SESSION_COOKIE, cookieOptions, readCookie, getUser, requireLogin };
