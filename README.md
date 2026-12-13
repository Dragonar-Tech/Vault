# Vault

A full-stack, Obsidian-inspired note-taking web app. Sign in with Google, write notes in Markdown, organize them with folders and tags, link them together with `[[wiki links]]`, and never lose work thanks to autosave and a 30-day trash.

## Features

**Writing**
- Markdown preview with sanitized HTML (headings, lists, code blocks, tables, checklists)
- Autosave 2 seconds after you stop typing, with a live "Saving... / Saved" indicator
- `[[Note title]]` wiki links: click to open the note, or create it if it does not exist yet
- Backlinks panel showing every note that links to the one you are reading
- Word and character count, unsaved-changes warning

**Organizing**
- Folders with a collapsible tree in the sidebar
- Tags with click-to-filter chips
- Pin important notes to the top
- Full-text search across titles, content and tags
- Sort by recently edited, newest, oldest or title

**Safety and convenience**
- Trash with restore, and permanent deletion after 30 days
- Export any note as a `.md` file
- Dark and light themes
- Keyboard shortcuts

**Accounts**
- Google OAuth login; every user only ever sees their own notes
- Session tokens stored hashed in the database, sent in `httpOnly` cookies

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript, HTML, CSS (no framework, no build step) |
| Backend | Node.js 22+, Express 5 |
| Database | [Turso](https://turso.tech) (libSQL / SQLite in the cloud) via `@libsql/client` |
| Auth | Google OAuth 2.0 with server-side sessions |
| Markdown | [marked](https://marked.js.org) + [DOMPurify](https://github.com/cure53/DOMPurify) |
| Fonts | IBM Plex Sans and IBM Plex Mono (served locally via `@fontsource`) |

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + S` | Save the note |
| `Ctrl/Cmd + K` | Focus the search box |
| `Alt + N` | New note |
| `Alt + P` | Toggle Markdown preview |

## Getting started

### Prerequisites

- Node.js 22.13 or newer
- A free [Turso](https://turso.tech) account
- A Google Cloud project with an OAuth client (see below)

### 1. Clone and install

```bash
git clone https://github.com/dragonar-tech/vault.git
cd vault
npm install
```

### 2. Create a Turso database

Create a database named `vault` in the Turso dashboard, then copy its **URL** (starts with `libsql://`) and generate an **auth token**. The tables are created automatically the first time the server starts.

### 3. Set up Google login

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and go to **APIs & Services → Credentials**.
2. Create an **OAuth client ID** of type *Web application*.
3. Under **Authorized redirect URIs**, add:
   ```
   http://localhost:3000/auth/google/callback
   ```
4. Copy the client ID and client secret.

### 4. Configure environment variables

Create a file named `.env` in the project root:

```env
PORT=3000
BASE_URL=http://localhost:3000

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

TURSO_DATABASE_URL=libsql://your-database-name.turso.io
TURSO_AUTH_TOKEN=your-turso-auth-token
```

Never commit `.env`. It is already listed in `.gitignore`.

### 5. Run it

```bash
npm start
```

Open <http://localhost:3000> and sign in with Google.

## Project structure

```
vault/
├── backend/
│   ├── server.js            # Starts the server, serves pages, mounts the routes
│   ├── config.js            # Settings read from environment variables
│   ├── google.js            # Talks to Google's OAuth endpoints
│   ├── middleware/
│   │   ├── auth.js          # Reads the session cookie, protects routes
│   │   └── validateNote.js  # Checks and cleans note data from the browser
│   └── routes/
│       ├── auth.js          # /auth/* login, callback, logout, current user
│       └── notes.js         # /api/notes/* the notes REST API
├── database/
│   ├── db.js                # Turso connection and table creation
│   ├── noteStore.js         # All note queries (scoped to one user)
│   ├── sessionStore.js      # Login session queries
│   └── userStore.js         # User queries
└── frontend/
    ├── index.html           # The notes app
    ├── login.html           # The login page
    ├── app.js               # UI logic and events
    ├── api.js               # All requests to the backend
    ├── theme.js             # Dark / light theme
    ├── styles.css           # Main styles
    └── extras.css           # Tags, preview, backlinks styles
```

## API

All `/api/notes` routes require a logged-in session and only touch the current user's notes.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/notes?search=&trash=1` | List notes (add `trash=1` for the trash) |
| `GET` | `/api/notes/categories` | List the user's folders |
| `GET` | `/api/notes/:id` | Read one note |
| `POST` | `/api/notes` | Create a note |
| `PUT` | `/api/notes/:id` | Update a note |
| `DELETE` | `/api/notes/:id` | Move a note to the trash |
| `POST` | `/api/notes/:id/restore` | Restore a note from the trash |
| `DELETE` | `/api/notes/:id/permanent` | Delete a trashed note forever |

Auth routes: `GET /auth/google`, `GET /auth/google/callback`, `GET /auth/me`, `POST /auth/logout`.

## Security notes

- Every database query is parameterized and filtered by the logged-in user's id.
- Session tokens are random 256-bit values; only their SHA-256 hash is stored.
- Cookies are `httpOnly` and `sameSite=lax`, and `secure` over HTTPS.
- The Google login flow checks a random `state` value to block forged callbacks.
- Markdown is sanitized with DOMPurify before it is shown.
- Note text is inserted with `textContent` wherever Markdown is not rendered.

## Roadmap

- [ ] Guest mode
- [ ] Profile page
- [ ] Public read-only share links
- [ ] Note version history

## Author

Built by **Aryan Khandelwal**, B.Tech CSE student at VIT Bhopal University.
[LinkedIn](https://linkedin.com/in/aryan-khandelwal-920963275)

## License

See the [LICENSE](LICENSE) file.
