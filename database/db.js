// Opens the SQLite database file and creates the tables if needed.
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync(path.join(__dirname, "vault.db"));
const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");

db.exec(schema);

// Notes saved before login existed have no owner column yet, so add it.
const noteColumns = db.prepare("PRAGMA table_info(notes)").all();
if (!noteColumns.some((column) => column.name === "user_id")) {
  db.exec("ALTER TABLE notes ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE");
}

module.exports = db;
