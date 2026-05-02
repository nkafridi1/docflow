# Architecture Note — DocFlow

## Overview

DocFlow is a full-stack document editing application with rich-text editing, document sharing, file attachments, and content import. It uses a classic client/server split: a React SPA talks to a REST API backed by SQLite via Prisma.

```
Browser (React + TipTap)
        │  HTTPS / REST + JWT
        ▼
Express 5 API (Node.js + TypeScript)
        │
        ├── Prisma ORM
        │       └── SQLite (swappable to Postgres)
        │
        └── Local filesystem  (attachment storage)
```

---

## Data Model

Four tables, all joined through foreign keys with cascade deletes:

```
User ──┬── Document (owned)
       └── DocumentShare ──── Document
                              Document ─── Attachment
```

| Model | Key fields |
|---|---|
| `User` | `id`, `email` (unique), `name`, `password` (bcrypt) |
| `Document` | `id`, `title`, `content` (TipTap JSON), `ownerId` |
| `DocumentShare` | `documentId`, `userId`, `permission` (`view`\|`edit`) — unique pair |
| `Attachment` | `id`, `documentId`, `filename`, `storedName` (UUID on disk), `mimeType`, `size` |

Document `content` is stored as TipTap's structured JSON, not HTML. This avoids the XSS surface area of raw HTML storage and round-trips losslessly through the editor.

---

## Backend Structure

```
backend/src/
├── routes/
│   ├── auth.ts           register / login / me
│   ├── documents.ts      CRUD — list, get, create, patch, delete
│   ├── sharing.ts        share by email, list shares, revoke
│   ├── attachments.ts    upload / list / download / delete attachments
│   ├── importContent.ts  append .txt/.md into an open document
│   └── upload.ts         create a new document from a .txt/.md file
├── middleware/
│   └── auth.ts           JWT verification — Bearer header or ?token= query param
├── lib/
│   ├── prisma.ts         singleton Prisma client
│   └── parseFileToTiptap.ts  shared .txt/.md → TipTap JSON parser
└── index.ts              Express app, CORS, error handler
```

### Key design decisions

**Permission checks inline, not in middleware.** Each mutating endpoint re-derives whether the caller is owner or has a matching share record. This keeps the access logic visible beside the operation it guards, and handles divergent rules cleanly (e.g., attachments allow deletion by uploader or owner).

**JWT with no refresh tokens.** Tokens expire after 7 days. Refresh tokens add storage and rotation complexity that isn't warranted at this scale. The 401 interceptor on the frontend clears the token and redirects to login on expiry.

**Server-side file parsing.** The `.txt`/`.md` → TipTap JSON conversion lives in `parseFileToTiptap.ts` on the backend and is shared between the "create from file" and "import into draft" flows with no duplication.

**Multer for uploads.** `fileFilter` enforces allowed types; `limits.fileSize` caps size. Both the upload-to-create (5 MB, `.txt`/`.md` only) and attachment (10 MB, any type) flows use separate Multer instances with different constraints.

---

## Frontend Structure

```
frontend/src/
├── api/
│   ├── client.ts         Axios instance — auth header injection + 401 redirect
│   ├── auth.ts           login / register / me
│   └── documents.ts      documents, shares, attachments, upload
├── components/
│   ├── EditorToolbar.tsx  bold / italic / heading / list controls
│   ├── ShareModal.tsx     share-by-email modal, permission selector, revoke
│   └── AttachmentsPanel.tsx  multi-file upload, list, bulk delete
├── context/
│   └── AuthContext.tsx   user session state + login/logout helpers
└── pages/
    ├── LoginPage.tsx      login + register form
    ├── DashboardPage.tsx  owned + shared document lists
    └── EditorPage.tsx     TipTap editor, import button, attachments panel
```

### Key design decisions

**TipTap over Quill.** TipTap has first-class React support, extensible node/mark architecture, and a clean ProseMirror foundation. Quill's React integration is a community wrapper around a jQuery-era library.

**Debounced auto-save.** Content is saved 1 second after the user stops typing. The debounce timer resets on every keystroke. A status indicator (`Saving…` / `All changes saved` / `Unsaved changes`) gives feedback without interrupting editing.

**Axios interceptors for auth.** A single response interceptor catches 401s globally and clears the token + redirects to `/login`. All per-request error handling is for feature-specific errors (share failed, upload rejected, etc.), surfaced inline next to the triggering action.

---

## Auth Flow

```
POST /api/auth/login
  → verify email + bcrypt.compare(password, hash)
  → sign JWT (7d expiry, HS256)
  → return { token, user }

Client stores token in localStorage.
Axios client.ts attaches it as Authorization: Bearer <token> on every request.
authenticate middleware verifies signature + expiry on every protected route.
```

---

## File Handling

```
POST /api/upload              (.txt / .md → new Document)
POST /api/documents/:id/import (.txt / .md → append to existing Document)
POST /api/documents/:id/attachments (any file → stored on disk, record in DB)
GET  /api/documents/:id/attachments/:attachId/download  (serves file; accepts ?token= for direct links)
```

Uploaded files are written to `backend/src/uploads/attachments/` under a UUID filename. The original filename is preserved in the `Attachment` table. On deletion, the record is removed from the DB and the file is unlinked from disk.

---

## Trade-offs and Known Limitations

| Area | Current | Production path |
|---|---|---|
| Real-time collaboration | Last-write-wins | Yjs + TipTap Collaboration + WebSocket |
| Attachment storage | Local filesystem | S3 / R2 — store object key in DB |
| Token lifecycle | 7-day JWT, no revocation | Short-lived access token + rotating HttpOnly refresh token |
| Markdown fidelity | Headings, bullets, numbered lists, paragraphs | Full CommonMark via `remark` |
| DB concurrency | SQLite single writer | Switch `DATABASE_URL` to Postgres — no other code changes |
| Sharing discovery | Must know recipient email | Invite-by-link flow |
