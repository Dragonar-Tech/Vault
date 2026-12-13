// Login routes. All paths here start with /auth
const crypto = require("node:crypto");
const express = require("express");
const config = require("../config");
const google = require("../google");
const userStore = require("../../database/userStore");
const sessionStore = require("../../database/sessionStore");
const { SESSION_COOKIE, cookieOptions, readCookie, requireLogin } = require("../middleware/auth");

const router = express.Router();
const STATE_COOKIE = "vault_oauth_state";

// Step 1: the "Continue with Google" button sends people here.
router.get("/google", (req, res) => {
  if (!config.googleClientId || !config.googleClientSecret) {
    return res.redirect("/login?error=not_configured");
  }

  // A random value we check on the way back, so nobody can trick
  // the browser into finishing a login it did not start.
  const state = crypto.randomBytes(16).toString("hex");
  res.cookie(STATE_COOKIE, state, { ...cookieOptions, maxAge: 10 * 60 * 1000 });

  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: google.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  res.redirect(`${config.googleAuthUrl}?${params}`);
});

// Step 2: Google sends the person back here after they approve.
router.get("/google/callback", async (req, res) => {
  const savedState = readCookie(req, STATE_COOKIE);
  res.clearCookie(STATE_COOKIE, cookieOptions);

  if (req.query.error) return res.redirect("/login?error=denied");

  const stateMatches = savedState && savedState === req.query.state;
  if (!stateMatches || typeof req.query.code !== "string") {
    return res.redirect("/login?error=failed");
  }

  try {
    const profile = await google.getProfile(req.query.code);
    const user = await userStore.findOrCreateGoogleUser(profile);
    const token = await sessionStore.create(user.id);

    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: sessionStore.SESSION_MS });
    res.redirect("/");
  } catch (error) {
    console.error(error.message);
    res.redirect("/login?error=failed");
  }
});

router.get("/me", requireLogin, (req, res) => {
  res.json({ name: req.user.name, email: req.user.email, isGuest: req.user.isGuest });
});

router.post("/logout", async (req, res) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await sessionStore.remove(token);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
});


// Guest mode: a temporary account with private notes, deleted after 7 days.
router.post("/guest", async (req, res) => {
  try {
    const user = await userStore.createGuest();
    const token = await sessionStore.create(user.id);

    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: userStore.GUEST_MS });
    res.redirect("/");
  } catch (error) {
    console.error(error.message);
    res.redirect("/login?error=failed");
  }
});


module.exports = router;
