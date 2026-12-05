# Vault

A full-stack web app for creating, managing and organizing personal notes.
People log in with Google, and every account only sees its own notes.

## Features
- Log in with Google (OAuth 2.0)
- Create, read, edit and delete notes
- Search by title or content
- Organize notes into collapsible folders and pin important ones
- Distraction-free editor with live word and character counts
- Dark (default) and light mode, remembered by the browser
- Notes are saved in a SQLite database
- Unsaved-change warnings and Ctrl+S to save

## Tech stack
| Layer    | Technology                      |
|----------|---------------------------------|
| Frontend | HTML, CSS, JavaScript           |
| Backend  | Node.js, Express                |
| Database | SQLite (built into Node.js)     |
| Login    | Google OAuth 2.0                |

## Set up Google login (one time)
1. Open https://console.cloud.google.com and create a new project.
2. Set up the OAuth consent screen: choose "External", name the app "Vault", and add your own Google email as a test user.
3. Go to APIs & Services, then Credentials, and create an "OAuth client ID" of type "Web application".
4. Under "Authorized redirect URIs" add exactly: `http://localhost:3000/auth/google/callback`
5. Copy the Client ID and Client Secret that Google shows you.
6. In the project folder, copy `.env.example` to a new file named `.env`.
7. Paste the Client ID and Client Secret into `.env`.

## Run it
Requires Node.js 22.13 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000 and click "Continue with Google".

## How login works
1. The login button opens `/auth/google`, which sends the browser to Google.
2. After you approve, Google sends the browser back to `/auth/google/callback` with a one-time code.
3. The backend trades the code for your name and email, then creates your user.
4. The backend starts a session: a random token goes in a cookie, and only its hash is stored in the database.
5. Every `/api/notes` request needs that cookie, and every query is limited to the logged-in user's notes.

## Folder structure
```
vault/
├── .env.example           copy to .env and add your Google keys
├── frontend/              what the user sees
│   ├── index.html         the notes app
│   ├── login.html         the login page
│   ├── login.js
│   ├── login.css
│   ├── styles.css
│   ├── theme.js           light and dark mode
│   ├── api.js             calls the backend
│   └── app.js             UI logic
├── backend/               request handling
│   ├── server.js
│   ├── config.js          reads the .env settings
│   ├── google.js          talks to Google
│   ├── routes/auth.js     login and logout routes
│   ├── routes/notes.js    notes API
│   └── middleware/
│       ├── auth.js        checks who is logged in
│       └── validateNote.js
└── database/              storage
    ├── schema.sql
    ├── db.js
    ├── userStore.js       queries for users
    ├── sessionStore.js    queries for login sessions
    └── noteStore.js       queries for notes
```

## API
Notes routes need a login (otherwise they reply 401).

| Method | Path                  | Action                  |
|--------|-----------------------|-------------------------|
| GET    | /auth/google          | Start Google login      |
| GET    | /auth/google/callback | Finish Google login     |
| GET    | /auth/me              | Current user            |
| POST   | /auth/logout          | Log out                 |
| GET    | /api/notes            | List and search         |
| GET    | /api/notes/categories | List categories         |
| GET    | /api/notes/:id        | Read one note           |
| POST   | /api/notes            | Create                  |
| PUT    | /api/notes/:id        | Update                  |
| DELETE | /api/notes/:id        | Delete                  |

## Notes
- Notes saved before login existed go to the first account that logs in.
- To put Vault on a real website, set `BASE_URL` to its https address and add `<that address>/auth/google/callback` as a redirect URI in Google.
