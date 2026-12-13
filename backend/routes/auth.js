// in the callback:
const user = await userStore.findOrCreateGoogleUser(profile);
const token = await sessionStore.create(user.id);

// logout route becomes async:
router.post("/logout", async (req, res) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await sessionStore.remove(token);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
});
