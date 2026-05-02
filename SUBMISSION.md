# Submission — DocFlow

## What Is Included

| File / Folder | Description |
|---|---|
| `backend/` | Express 5 + TypeScript REST API, Prisma schema, migrations, tests |
| `frontend/` | React 18 + TypeScript + Vite SPA |
| `README.md` | Local setup, run instructions, API reference, deployment guide |
| `ARCHITECTURE.md` | Standalone architecture note (data model, design decisions, trade-offs) |
| `AI_WORKFLOW.md` | How Claude Code was used, what was changed or rejected, verification approach |
| `SUBMISSION.md` | This file |
| `WALKTHROUGH_VIDEO.txt` | Walkthrough video URL |

---

## Live Deployment

**Live URL:** `COULDN'T DEPLOY`

Recommended deployment path: **Railway (backend) + Vercel (frontend)**. Full instructions are in `README.md` under the Deployment section.

---

## Submission Link

**Link:** `https://drive.google.com/drive/folders/1SELhEVrL6VF65QUWL-S_QLGvlU-6E0F5?usp=sharing`
## Test Accounts

The seed script creates two demo users. Run `npm run seed` in the `backend/` directory to (re-)populate them.

| Email | Password | What they own / can access |
|---|---|---|
| `alice@example.com` | `password123` | Owns "Project Kickoff Notes"; has shared it with Bob (edit) |
| `bob@example.com` | `password123` | Owns "Meeting Agenda"; has edit access to Alice's document |

These accounts are pre-configured to demonstrate the sharing flow without any manual setup.

---

## What Is Working

- **Authentication** — register, login, JWT-based session, 401 redirect
- **Document CRUD** — create, rename (inline click), auto-save, delete
- **Rich-text editor** — Bold, Italic, Underline, H1/H2/H3, bullet lists, numbered lists, Undo/Redo (TipTap/ProseMirror)
- **Create from file** — Upload a `.txt` or `.md` file from the dashboard; it becomes a new editable document
- **Import into draft** — Inside an open document, import a `.txt` or `.md` file to append its content after the existing text
- **File attachments** — Attach any file(s) to a document; list, download, delete individually, or bulk-delete
- **Sharing** — Share by email with `view` or `edit` permission; revoke access at any time
- **Dashboard separation** — "My Documents" vs "Shared with me", each badged by permission
- **Persistence** — All data survives server restarts (SQLite)
- **Integration tests** — 5 auth route tests (register, duplicate, login, wrong password, unknown email) via Jest + Supertest

---

## What Is Incomplete / Not Implemented

- **Real-time collaboration** — Concurrent edits result in last-write-wins. Adding Yjs + the TipTap Collaboration extension + a WebSocket server would enable true real-time sync.
- **No walkthrough video recorded yet** — Update `WALKTHROUGH_VIDEO.txt` with the URL before final submission.
- **No live deployment yet** — Follow the Railway + Vercel instructions in `README.md` and update the Live URL above.
- **Markdown import fidelity** — The `.md` parser handles headings, bullet lists, numbered lists, and paragraphs. Full CommonMark (inline code, blockquotes, tables, nested lists) would require a proper `remark`-based AST parser.
- **Invite by link** — Sharing currently requires knowing the recipient's email. A shareable link flow (generate token, recipient claims it on first visit) was not implemented.
- **Attachment storage at scale** — Files are stored on the local filesystem. Production path: stream directly to S3/R2 on upload, store only the object key in the database.

---

## What I Would Build Next (given another 2–4 hours)

1. **Yjs real-time collaboration** — TipTap ships a first-party `@tiptap/extension-collaboration` extension. Wiring it to a `y-websocket` server would take roughly 2 hours and would be the highest-impact addition.
2. **Invite-by-link sharing** — Generate a signed URL (JWT with documentId + permission embedded), render a claim page, and create the share record on first authenticated visit. About 1.5 hours.
3. **S3/R2 attachment storage** — Replace the Multer disk storage with a streaming upload to an S3-compatible bucket. The DB schema doesn't change (just store the object key instead of the local path). About 1 hour.
4. **Document tests + sharing tests** — Extend the test suite to cover CRUD permission enforcement and the share/revoke/access cycle. About 1 hour.

