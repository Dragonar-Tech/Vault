// Talks to Google: trades the one-time login code for the person's profile.
const config = require("./config");

const redirectUri = `${config.baseUrl}/auth/google/callback`;

async function getProfile(code) {
  // Step 1: send the code (plus our secret) to Google and get an access token
  const tokenResponse = await fetch(config.googleTokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) throw new Error("Google did not accept the login code");
  const { access_token } = await tokenResponse.json();

  // Step 2: use the access token to ask who is logging in
  const infoResponse = await fetch(config.googleUserInfoUrl, {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!infoResponse.ok) throw new Error("Could not read the Google profile");
  const info = await infoResponse.json();

  return {
    googleId: String(info.sub),
    email: info.email || "",
    name: info.name || info.email || "Vault user",
  };
}

module.exports = { getProfile, redirectUri };
