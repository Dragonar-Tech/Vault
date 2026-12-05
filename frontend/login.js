// Shows a message if a login attempt failed (the server adds ?error=... to the address).
const messages = {
  not_configured: "Google login is not set up yet. Add your Google keys to the .env file (see README).",
  denied: "Google sign-in was cancelled.",
  failed: "Login failed. Please try again.",
};

const code = new URLSearchParams(window.location.search).get("error");

if (code) {
  const box = document.getElementById("login-error");
  box.textContent = messages[code] || messages.failed;
  box.hidden = false;
}
