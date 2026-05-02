# DocFlow — Google Docs-style Collaborative Document Editor

A full-stack document editing application with rich-text editing, file attachments, content import, and document sharing between users.

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Setup & Run Instructions](#setup--run-instructions)
4. [Deployment](#deployment)
5. [Validation & Error Handling](#validation--error-handling)
6. [Automated Tests](#automated-tests)
7. [API Reference](#api-reference)
8. [Architecture Notes](#architecture-notes)

---

## Features

| Feature | Description |
|---------|-------------|
| **Rich-text editing** | Bold, Italic, Underline, Headings (H1/H2/H3), Bullet lists, Numbered lists, Undo/Redo |
| **Auto-save** | Content is saved 1 second after the user stops typing; status shown in header |
| **Rename documents** | Click the document title inline to rename it |
| **Create from file** | Upload a `.txt` or `.md` file from the dashboard — it becomes a new editable document |
| **Import into draft** | Inside an open document, import a `.txt` or `.md` file to append its content after the existing text |
| **File attachments** | Attach any file(s) to a document; attachments are listed, downloadable, and deletable (individually or in bulk) |
| **Sharing** | Owners share by email, granting `view` or `edit` permission; access can be revoked at any time |
| **Owned vs. shared** | Dashboard separates your documents from ones shared with you, each badged accordingly |
| **Persistence** | All data (documents, shares, attachments) survives server restarts via SQLite |

---

## Tech Stack

| Layer | Technology | Reason |
|-------|------------|--------|
| Frontend framework | React 18 + TypeScript + Vite | Fast HMR, strong typing, modern toolchain |
| Styling | Tailwind CSS v3 | Utility-first, no runtime overhead |
| Rich-text editor | TipTap (ProseMirror) | Best-in-class React integration, extensible, stores structured JSON |
| HTTP client | Axios | Interceptor support for auth header injection and 401 handling |
| Backend framework | Node.js + Express 5 + TypeScript | Lightweight, well-understood, easy to deploy |
| ORM | Prisma 5 | Type-safe queries, zero-config migrations, easy Postgres swap |
| Database | SQLite | Zero-dependency local persistence; swap URL for Postgres in production |
| Auth | JWT + bcryptjs | Stateless, no session store needed at this scale |
| File upload | Multer | Mature, well-documented multipart handler for Express |
| Testing | Jest + ts-jest + Supertest | In-process HTTP testing with real DB, no mocks needed |

---

## Setup & Run Instructions

### Prerequisites

- **Node.js** ≥ 18  
- **npm** ≥ 9

Clone or unzip the project, then follow the steps below. Both services must be running at the same time.

---

### 1. Backend

```bash
cd backend

# Install dependencies
npm install

# Create the SQLite database and apply schema migrations
npx prisma migrate dev --name init

# Seed two demo users and sample documents
npm run seed

# Start the development server (hot-reload via ts-node-dev)
npm run dev
# → running at http://localhost:3001
```

**Demo accounts created by seed:**

| Email | Password | Role |
|-------|----------|------|
| `alice@example.com` | `password123` | Owns "Project Kickoff Notes", shared with Bob |
| `bob@example.com` | `password123` | Has edit access to Alice's document, owns "Meeting Agenda" |

---

### 2. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
# → running at http://localhost:5173
```

Open http://localhost:5173 in your browser. Log in with one of the demo accounts above.

---

### 3. Environment variables

Both services use sensible defaults for local development — no `.env` changes are required to run locally.

**`backend/.env`** (already present, do not commit to a real repo):

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="super-secret-jwt-key-change-in-production"
PORT=3001
```

**`frontend/.env`** (already present):

```env
VITE_API_URL=http://localhost:3001/api
```

For production, change `JWT_SECRET` to a random 256-bit string and `DATABASE_URL` to a Postgres connection string.

---

### 4. Run tests

```bash
cd backend
npm test
```

Expected output:

```
Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
```

---

### 5. Production build (optional)

```bash
# Backend
cd backend && npm run build && npm start

# Frontend — generates static files in frontend/dist/
cd frontend && npm run build
```

Serve `frontend/dist/` from any static host (Netlify, Vercel, Nginx) and point `VITE_API_URL` at your deployed backend URL.

---

## Deployment

### Recommended: Railway (backend) + Vercel (frontend)

This is the simplest zero-cost path that requires no custom server configuration.

#### Backend → Railway

1. Push the `backend/` directory to a GitHub repository.
2. Create a new project at [railway.app](https://railway.app) → **Deploy from GitHub repo**.
3. Add a **PostgreSQL** plugin — Railway auto-sets `DATABASE_URL`.
4. Set these environment variables in the Railway dashboard:

   | Variable | Value |
   |----------|-------|
   | `JWT_SECRET` | A long random string |
   | `FRONTEND_URL` | Your Vercel frontend URL (set after step 2 below) |

5. In `railway.json` (or via the UI), set the **Start command**:
   ```bash
   npx prisma migrate deploy && npm run seed && node dist/index.js
   ```
6. Set the **Build command**:
   ```bash
   npm install && npm run build
   ```
7. Railway assigns a public URL — note it for the frontend step.

#### Frontend → Vercel

1. Push the `frontend/` directory to a GitHub repository.
2. Import it at [vercel.com](https://vercel.com) → **New Project**.
3. Set this environment variable:

   | Variable | Value |
   |----------|-------|
   | `VITE_API_URL` | `https://<your-railway-url>/api` |

4. Deploy. Vercel auto-builds on every push to `main`.

#### CORS

The backend reads `FRONTEND_URL` from the environment and uses it as the allowed CORS origin. If that variable is not set, it defaults to `http://localhost:5173`. For production, set it to your Vercel URL.

```typescript
// backend/src/index.ts
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173", credentials: true }));
```

#### Swapping to Postgres

The only change needed is in `DATABASE_URL`. Prisma handles the rest:

```env
DATABASE_URL="postgresql://user:password@host:5432/docflow"
```

Then run:
```bash
npx prisma migrate deploy
```

No application code changes required.

---

## Validation & Error Handling

Validation is applied at the API boundary. All error responses follow the shape `{ "error": "<message>" }` with an appropriate HTTP status code.

### Authentication middleware

Every protected route passes through `authenticate` in `src/middleware/auth.ts`. It accepts a token either from the `Authorization: Bearer <token>` header or a `?token=` query parameter (used for file download links).

| Condition | HTTP status | Error message |
|-----------|-------------|---------------|
| No token provided | 401 | `"Missing or invalid authorization header"` |
| Token is expired or invalid signature | 401 | `"Invalid or expired token"` |

### Auth routes (`/api/auth`)

| Endpoint | Validation | Status on failure |
|----------|------------|-------------------|
| `POST /register` | `email`, `name`, `password` all required | 400 |
| `POST /register` | Email must be unique | 409 |
| `POST /login` | `email` and `password` required | 400 |
| `POST /login` | Wrong email or password | 401 (same message for both — avoids email enumeration) |

### Document routes (`/api/documents`)

| Endpoint | Validation | Status on failure |
|----------|------------|-------------------|
| `GET /:id` | Document must exist | 404 |
| `GET /:id` | User must be owner or have a share record | 403 |
| `PATCH /:id` | Document must exist | 404 |
| `PATCH /:id` | User must be owner or have `edit` permission | 403 |
| `DELETE /:id` | Document must exist | 404 |
| `DELETE /:id` | Only the owner may delete | 403 |

### Sharing routes (`/api/documents/:id/share`)

| Endpoint | Validation | Status on failure |
|----------|------------|-------------------|
| `POST` | `email` is required | 400 |
| `POST` | `permission` must be `"view"` or `"edit"` | 400 |
| `POST` | Only the document owner can share | 403 |
| `POST` | Target user must exist | 404 |
| `POST` | Cannot share a document with yourself | 400 |
| `DELETE /:userId` | Only the owner can revoke access | 403 |

### File upload routes

| Endpoint | Validation | Status on failure |
|----------|------------|-------------------|
| `POST /api/upload` | File must be present | 400 |
| `POST /api/upload` | Only `.txt` and `.md` accepted | 400 (Multer `fileFilter`) |
| `POST /api/upload` | Max 5 MB | 400 (Multer `limits`) |
| `POST /api/documents/:id/attachments` | File must be present | 400 |
| `POST /api/documents/:id/attachments` | User must have `edit` access | 403 |
| `POST /api/documents/:id/attachments` | Max 10 MB | 400 (Multer `limits`) |
| `POST /api/documents/:id/import` | File must be present | 400 |
| `POST /api/documents/:id/import` | Only `.txt` and `.md` accepted | 400 |
| `POST /api/documents/:id/import` | User must have `edit` access | 403 |

### Frontend error handling

- All API calls are made through a shared Axios instance (`src/api/client.ts`). A response interceptor catches `401` responses globally and redirects to `/login`, clearing the stored token.
- Per-action errors (share failed, upload failed, import failed) are surfaced inline next to the relevant button — no full-page error states.
- File type and size restrictions are communicated in the UI before upload (label text, accept attribute) and again as an error message if the server rejects the file.

---

## Automated Tests

Tests live in `backend/src/__tests__/auth.test.ts` and use **Jest + ts-jest + Supertest**. They spin up an in-process Express app connected to the real SQLite database — no mocks, no fakes.

```bash
cd backend
npm test
```

### What is tested

```
Auth routes
  ✓ registers a new user and returns a token
  ✓ rejects duplicate registration
  ✓ logs in with correct credentials
  ✓ rejects login with wrong password
  ✓ rejects login for unknown email
```

These five cases collectively verify the core auth contract:

- **Happy path** — a new user can register and receive a usable JWT
- **Conflict detection** — duplicate email returns `409`, not a database crash
- **Credential validation** — wrong password and unknown email both return `401` (same message intentionally, to avoid leaking whether an email is registered)
- **Input validation** — the test suite can be extended to cover missing-field `400` cases

### Why real-database tests

The test database is the same SQLite file used for development. Each test run creates a uniquely-named user (`test-<timestamp>@example.com`) and deletes it in `afterAll`, keeping runs idempotent. Using a real database over mocks catches issues that only manifest at the data layer — constraint violations, relation queries, transaction behaviour — which is where most backend bugs live.

### Extending the suite

Add a new file under `backend/src/__tests__/` — the Jest config picks up `**/*.test.ts` automatically. Suggested next tests:

- `documents.test.ts` — CRUD operations and permission enforcement
- `sharing.test.ts` — share, verify access from second user, revoke, verify denial
- `upload.test.ts` — file type rejection, successful parse-and-create

---

## API Reference

All endpoints except `/api/auth/register`, `/api/auth/login`, and `/health` require an `Authorization: Bearer <token>` header.

### Health

```
GET /health → { "status": "ok" }
```

### Auth

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/auth/register` | `{ email, name, password }` | `{ token, user }` |
| `POST` | `/api/auth/login` | `{ email, password }` | `{ token, user }` |
| `GET`  | `/api/auth/me` | — | `{ id, email, name }` |

### Documents

| Method | Path | Body | Response |
|--------|------|------|----------|
| `GET` | `/api/documents` | — | `{ owned: [...], shared: [...] }` |
| `GET` | `/api/documents/:id` | — | Document + `isOwner` + `permission` + `shares` |
| `POST` | `/api/documents` | `{ title?, content? }` | Created document |
| `PATCH` | `/api/documents/:id` | `{ title?, content? }` | Updated document |
| `DELETE` | `/api/documents/:id` | — | `204 No Content` |

### Sharing

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/documents/:id/share` | `{ email, permission }` | Share record |
| `GET` | `/api/documents/:id/shares` | — | Array of share records |
| `DELETE` | `/api/documents/:id/share/:userId` | — | `204 No Content` |

### Attachments

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/documents/:id/attachments` | `multipart: file` | Attachment record |
| `GET` | `/api/documents/:id/attachments` | — | Array of attachment records |
| `GET` | `/api/documents/:id/attachments/:attachId/download` | — | File download (also accepts `?token=`) |
| `DELETE` | `/api/documents/:id/attachments/:attachId` | — | `204 No Content` |

### Import

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/documents/:id/import` | `multipart: file (.txt/.md)` | Updated document with appended content |

### Upload (create new document from file)

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/upload` | `multipart: file (.txt/.md)` | Newly created document |

---

## Architecture Notes

### What I prioritized and why

**1. Structured content storage over HTML**

Document content is stored as TipTap JSON rather than HTML. The tradeoff: JSON is slightly harder to eyeball in the database, but it avoids the sanitization surface area that raw HTML introduces (XSS via stored content, inconsistent heading nesting, browser-specific serialization). TipTap's `getJSON()` / `setContent()` round-trip is lossless, and the format is stable across editor versions.

**2. Permission checks at the route handler, not in middleware**

Each mutating endpoint re-derives whether the calling user is an owner or has an appropriate share record. This is slightly more verbose than a single `requireEditAccess` middleware, but it keeps the access logic visible next to the operation it guards. When the logic for different endpoints diverges (e.g., attachments allow deletion by uploader *or* owner), a shared middleware would require extra parameters and become harder to follow. Explicit is better than clever here.

**3. JWT with no refresh tokens**

Tokens expire after 7 days. Refresh tokens add complexity (storage, rotation, revocation) that isn't justified at this scope. The token is stored in `localStorage` and attached to every request by an Axios interceptor — if it expires, the 401 interceptor clears it and redirects to login. Upgrading to short-lived access tokens + rotating refresh tokens is a one-file change to the auth module.

**4. SQLite for zero-friction local setup**

No Docker, no cloud account, no connection string to share. A reviewer can clone the repo and have it running in under two minutes. Prisma abstracts the database so switching to Postgres for production is a single `DATABASE_URL` change — the schema, migrations, and query code are identical.

**5. Debounced auto-save instead of explicit save button**

Saving 1 second after the user stops typing mirrors what Google Docs does and removes the cognitive overhead of remembering to save. The save status indicator (`All changes saved` / `Saving…` / `Unsaved changes`) gives clear feedback without interrupting the editing flow. The debounce timer is cleared and reset on every keystroke, so a fast typist never triggers mid-sentence saves.

**6. File parsing on the server, not the client**

The `.txt`/`.md` → TipTap JSON conversion happens in `src/lib/parseFileToTiptap.ts` on the backend. This keeps the frontend thin (it only sends a multipart POST), makes the parsing logic testable in isolation, and means the same parser is shared by both the "create new document" and "import into existing draft" flows without any code duplication.

---

### Trade-offs and known limitations

| Area | Current behaviour | Production path |
|------|-------------------|-----------------|
| Real-time collaboration | Last-write-wins on concurrent edits | Add Yjs + TipTap Collaboration extension + WebSocket server |
| Attachment storage | Stored on local filesystem under `src/uploads/` | Stream directly to S3 / R2 on upload; store only the object key in the DB |
| Auth token lifetime | 7-day JWT, no revocation | Short-lived access token (15 min) + rotating refresh token in an `HttpOnly` cookie |
| Markdown import fidelity | Headings, bullet lists, numbered lists, paragraphs | Add a proper Markdown-to-ProseMirror parser (e.g., `remark`) for full CommonMark support |
| Email delivery | Users must know each other's email in advance | Add an invite-by-link flow so owners can share without knowing whether the recipient has an account |
| SQLite concurrency | Single writer at a time; fine for single-node | Switch `DATABASE_URL` to Postgres; no other code changes needed |

---

### Directory structure

```
assignment/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Data models: User, Document, Attachment, DocumentShare
│   │   └── migrations/            # Auto-generated SQL migration history
│   ├── src/
│   │   ├── __tests__/
│   │   │   └── auth.test.ts       # Auth route integration tests
│   │   ├── lib/
│   │   │   ├── prisma.ts          # Singleton Prisma client
│   │   │   └── parseFileToTiptap.ts  # Shared .txt/.md → TipTap JSON converter
│   │   ├── middleware/
│   │   │   └── auth.ts            # JWT authentication middleware
│   │   ├── routes/
│   │   │   ├── auth.ts            # Register / login / me
│   │   │   ├── documents.ts       # Document CRUD
│   │   │   ├── sharing.ts         # Share / revoke / list shares
│   │   │   ├── attachments.ts     # Upload / list / download / delete attachments
│   │   │   ├── importContent.ts   # Append file content into existing document
│   │   │   └── upload.ts          # Create new document from uploaded file
│   │   ├── seed.ts                # Demo data seeder
│   │   └── index.ts               # Express app entry point
│   ├── .env                       # Local environment variables (not committed in real projects)
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── api/
    │   │   ├── client.ts          # Axios instance with auth interceptor
    │   │   ├── auth.ts            # Login / register / me calls
    │   │   └── documents.ts       # Document, sharing, attachment, upload API calls
    │   ├── components/
    │   │   ├── EditorToolbar.tsx  # Bold / italic / heading / list toolbar
    │   │   ├── ShareModal.tsx     # Share-by-email modal with permission selector
    │   │   └── AttachmentsPanel.tsx  # Multi-file upload, list, bulk delete
    │   ├── context/
    │   │   └── AuthContext.tsx    # User session state + login/logout helpers
    │   ├── pages/
    │   │   ├── LoginPage.tsx      # Login + register form
    │   │   ├── DashboardPage.tsx  # Document list (owned + shared)
    │   │   └── EditorPage.tsx     # TipTap editor + import button + attachments panel
    │   └── main.tsx
    ├── .env
    └── package.json
```
# docflow
