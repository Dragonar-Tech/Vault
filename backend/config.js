// Settings read from environment variables (see .env.example).
const port = process.env.PORT || 3000;

module.exports = {
  port,
  baseUrl: process.env.BASE_URL || `http://localhost:${port}`,

  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",

  // Google's addresses. They only change when testing with a fake Google.
  googleAuthUrl: process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  googleTokenUrl: process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
  googleUserInfoUrl:
    process.env.GOOGLE_USERINFO_URL || "https://openidconnect.googleapis.com/v1/userinfo",
};
