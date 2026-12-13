<div align="center">

# Vault

**A fast, private, Obsidian-inspired notes app.**
Markdown, `[[wiki links]]`, backlinks, tags, autosave and a safety-net trash, backed by a cloud SQLite database.

![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Turso](https://img.shields.io/badge/Turso-libSQL-4FF8D2?logoColor=black)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)
![License](https://img.shields.io/badge/License-see_LICENSE-blue)

**[Live demo]([<your-vercel-url>](https://vault-livid-eight.vercel.app/))** &nbsp;·&nbsp; click **Continue as guest** to try it without signing up


## Why I built it

I wanted a notes app I fully understood, from the database to the pixels, instead of another tutorial todo list. Vault is a complete full-stack product: real authentication, per-user data, a cloud database, and a deployed URL. I kept the frontend dependency-free on purpose, so every interaction is plain JavaScript I can explain line by line.

## Features

| | |
|---|---|
| **Writing** | Markdown preview, autosave (2 s after you stop typing), word count, unsaved-changes warning |
| **Linking** | `[[Note title]]` wiki links (click to open, or create the note if it doesn't exist) and a **backlinks** panel |
| **Organizing** | Folders, tags with click-to-filter chips, pinned notes, full-text search, four sort orders |
| **Safety** | Trash with one-click restore, permanent deletion after 30 days, export any note as `.md` |
| **Accounts** | Google sign-in **or** one-click guest mode; every user only ever sees their own notes |
| **Comfort** | Dark and light themes, keyboard shortcuts, responsive layout |

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + S` | Save |
| `Ctrl/Cmd + K` | Focus search |
| `Alt + N` | New note |
| `Alt + P` | Toggle Markdown preview |

## How it works

```mermaid
flowchart LR
    B["Browser<br/>(vanilla JS)"] -- "REST + session cookie" --> E["Express 5 API"]
    E -- "libSQL over HTTPS" --> T[("Turso<br/>users · notes · sessions")]
    B -. "OAuth 2.0" .-> G["Google"]
    E -. "token exchange" .-> G
```

- The browser talks to the Express API with `fetch`. All requests live in one file (`frontend/api.js`).
- Express checks the session cookie on every `/api/notes` request and scopes each query to the logged-in user.
- Notes, users and sessions live in Turso, a hosted SQLite (libSQL) database.
- On Vercel, the whole Express app runs as a single serverless function.

## Design decisions

- **Server-side sessions with hashed tokens.** The cookie holds a random 256-bit token; the database stores only its SHA-256 hash, so a leaked database can't be used to log in.
- **Soft delete for the trash.** Deleting sets a `deleted_at` timestamp, so restoring is a single update. Trashed notes older than 30 days are purged automatically.
- **Wiki links and backlinks computed in the browser.** The note list is already loaded, so resolving `[[links]]` and finding backlinks needs no extra endpoints or tables.
- **Markdown is sanitized.** Output from `marked` goes through DOMPurify before it touches the DOM, so a note can't run scripts.
- **Guest accounts instead of a demo login.** Each guest gets their own private account, so visitors never see each other's notes. Guest accounts and their data are deleted automatically after 7 days.
- **No frontend framework.** The UI is small enough that plain JavaScript stays readable, and there is no build step to break.

## What I learned

- Moving from a local SQLite file to a network database turned every query `async`, which meant reworking the stores, routes and middleware that call them.
- Serverless platforms have no persistent disk, so sessions and notes must live in the database, and static files must be served the platform's way.
- Environment variables are per-environment: the app worked locally and crashed on Vercel until the same variables were set there.
- OAuth is mostly about being careful: a random `state` value, exact redirect URIs, and never exposing the client secret to the browser.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript, HTML, CSS (no framework, no build step) |
| Backend | Node.js 22+, Express 5 |
| Database | [Turso](https://turso.tech) (libSQL) via `@libsql/client` |
| Auth | Google OAuth 2.0, cookie sessions, guest accounts |
| Markdown | [marked](https://marked.js.org) + [DOMPurify](https://github.com/cure53/DOMPurify) |
| Fonts | IBM Plex Sans and Mono via `@fontsource` |
| Hosting | Vercel |

## Getting started

### Prerequisites

- Node.js 22.13 or newer
- A free [Turso](https://turso.tech) account
- A Google Cloud project with an OAuth client

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/vault.git
cd vault
npm install
```

### 2. Create the database

In the Turso dashboard, create a database called `vault`. Copy its **URL** (starts with `libsql://`) and generate an **auth token**. Tables are created automatically the first time the server starts.

### 3. Set up Google sign-in

1. In the [Google Cloud Console](https://console.cloud.google.com/), open **APIs & Services → Credentials**.
2. Create an **OAuth client ID** of type *Web application*.
3. Add this under **Authorized redirect URIs**:
   ```
   http://localhost:3000/auth/google/callback
   ```
4. Copy the client ID and secret.

### 4. Add your environment variables

Create a `.env` file in the project root (it is gitignored):

```env
PORT=3000
BASE_URL=http://localhost:3000

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

TURSO_DATABASE_URL=libsql://your-database-name.turso.io
TURSO_AUTH_TOKEN=your-turso-auth-token
```

### 5. Run

```bash
npm start
```

Open <http://localhost:3000>.

## Deploying to Vercel

1. Push the repository to GitHub and import it at [vercel.com/new](https://vercel.com/new). Vercel detects Express automatically.
2. In **Settings → Environment Variables**, add the same variables as your `.env`, except `PORT`. Set `BASE_URL` to your live address, for example `https://vault.vercel.app` (HTTPS, no trailing slash).
3. **Redeploy.** Variables only apply to new deployments.
4. Add `https://<your-domain>/auth/google/callback` to your Google OAuth client's authorized redirect URIs.

> While the Google consent screen is in *Testing* mode, only the test users you list can sign in with Google. Guest mode lets everyone else try the app.

## Project structure

```
vault/
├── backend/
│   ├── server.js            # Starts the server, serves pages, mounts routes
│   ├── config.js            # Settings read from environment variables
│   ├── google.js            # Google OAuth requests
│   ├── middleware/
│   │   ├── auth.js          # Reads the session cookie, protects routes
│   │   └── validateNote.js  # Validates and cleans note data
│   └── routes/
│       ├── auth.js          # Google login, guest mode, logout, current user
│       └── notes.js         # Notes REST API
├── database/
│   ├── db.js                # Turso connection and table creation
│   ├── noteStore.js         # Note queries, always scoped to one user
│   ├── sessionStore.js      # Login session queries
│   └── userStore.js         # User and guest account queries
└── frontend/
    ├── index.html           # The notes app
    ├── login.html           # Login page
    ├── app.js               # UI logic and events
    ├── api.js               # All requests to the backend
    ├── theme.js             # Dark / light theme
    ├── styles.css           # Main styles
    └── extras.css           # Tags, preview, backlinks, guest notice
```

## API

`/api/notes` routes require a session and only ever touch the current user's notes.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/notes?search=&trash=1` | List notes (`trash=1` lists the trash) |
| `GET` | `/api/notes/categories` | List folders |
| `GET` | `/api/notes/:id` | Read one note |
| `POST` | `/api/notes` | Create a note |
| `PUT` | `/api/notes/:id` | Update a note |
| `DELETE` | `/api/notes/:id` | Move a note to the trash |
| `POST` | `/api/notes/:id/restore` | Restore from the trash |
| `DELETE` | `/api/notes/:id/permanent` | Delete a trashed note forever |

Auth: `GET /auth/google`, `GET /auth/google/callback`, `POST /auth/guest`, `GET /auth/me`, `POST /auth/logout`.

## Security

- Every query is parameterized and filtered by the logged-in user's id.
- Session tokens are random and stored only as SHA-256 hashes.
- Cookies are `httpOnly` and `sameSite=lax`, and `secure` over HTTPS.
- The Google flow verifies a random `state` value to block forged callbacks.
- Markdown output is sanitized with DOMPurify; other note text is inserted with `textContent`.
- Guest accounts and all their data are deleted automatically after 7 days.

## Roadmap

- [ ] Public read-only share links
- [ ] Note version history
- [ ] Image uploads

## Author

Built by **Aryan Khandelwal**, B.Tech CSE student at VIT Bhopal University.
[LinkedIn](https://linkedin.com/in/aryan-khandelwal-920963275)

## License

See the [LICENSE](LICENSE) file.
