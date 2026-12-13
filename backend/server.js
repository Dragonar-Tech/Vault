// Starts the web server: serves the frontend, the login routes and the notes API.
const path = require("node:path");
const express = require("express");
const config = require("./config");
const { initDb } = require("../database/db");
const authRouter = require("./routes/auth");
const notesRouter = require("./routes/notes");
const { getUser, requireLogin } = require("./middleware/auth");
const app = express();
const frontend = path.join(__dirname, "..", "frontend");
app.use(express.json({ limit: "1mb" }));


app.get("/", async (req, res) => {
  if (!(await getUser(req))) return res.redirect("/login");
  res.sendFile(path.join(frontend, "index.html"));
});
app.get("/login", async (req, res) => {
  if (await getUser(req)) return res.redirect("/");
  res.sendFile(path.join(frontend, "login.html"));
});
// The two pages: the app needs a login, the login page is for people who are logged out.
app.get("/", (req, res) => {
  if (!getUser(req)) return res.redirect("/login");
  res.sendFile(path.join(frontend, "index.html"));
});
app.get("/login", (req, res) => {
  if (getUser(req)) return res.redirect("/");
  res.sendFile(path.join(frontend, "login.html"));
});

app.use(express.static(frontend, { index: false }));
// Font files installed by npm, so the app also works offline
app.use("/fonts", express.static(path.join(__dirname, "..", "node_modules", "@fontsource")));

app.use("/auth", authRouter);
app.use("/api/notes", requireLogin, notesRouter);

// Handles any error thrown above, so the app always replies with JSON.
app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status === 500) console.error(error);
  const message = status === 500 ? "Something went wrong" : error.message;
  res.status(status).json({ error: message });
});

// Set up the database first, then start the server.
// Locally: set up the database, then start the server.
// On Vercel: just export the app, Vercel runs it for us.
// Locally: set up the database, then start the server.
// On Vercel: just export the app, Vercel runs it for us.
if (require.main === module) {
  initDb()
    .then(() => {
      app.listen(config.port, "127.0.0.1", (error) => {
        if (error) throw error;
        console.log(`Vault is running at ${config.baseUrl}`);
        if (!config.googleClientId) console.log("Google login is not set up yet. See README.md.");
      });
    })
    .catch((error) => {
      console.error("Could not connect to the database:", error.message);
      process.exit(1);
    });
}

module.exports = app;
