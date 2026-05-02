# AI-Native Workflow Note

## Tools Used

**Primary tool: Claude Code (Anthropic) — `claude-sonnet-4-6`**

Claude Code was used as an agentic CLI assistant throughout the entire build. It read files, wrote code, ran shell commands, executed migrations, and tested endpoints — all within a single conversation session. No other AI tools were used.

---

## Where AI Materially Sped Up the Work

**Boilerplate elimination**

The parts of this project that are structurally predictable but time-consuming to type — Prisma schema, Express route skeletons, Axios API client wrappers, React context setup, TipTap editor integration — were generated in a single pass. What would have taken 2–3 hours of setup was done in under 20 minutes. The AI knew the conventions for each library without needing me to look them up.

**Cross-cutting changes**

When Prisma 7 turned out to have breaking changes (the datasource URL moved from `schema.prisma` to a runtime adapter), the AI diagnosed the error from the stack trace, tried the correct adapter approach, hit a second failure, and ultimately made the right call to downgrade to Prisma 5. That entire debug loop — multiple wrong turns included — took about 10 minutes instead of the 45-60 minutes it would have taken me to read migration guides cold.

**Parallel file generation**

The AI wrote `documents.ts`, `sharing.ts`, `upload.ts`, `auth.ts`, and the middleware in one shot with consistent patterns. Similarly on the frontend, the dashboard, editor, login page, share modal, and auth context were all written together. The consistency between files was higher than I typically get when writing them one at a time over multiple sessions.

**Validation and error handling coverage**

Rather than bolting on error handling at the end, the AI wrote it inline from the start — 400 for missing fields, 403 for wrong permissions, 404 for missing records, 409 for duplicate email. Getting that coverage up front instead of discovering gaps during manual testing saved meaningful time.

---

## What I Changed or Rejected

**The initial feature scope was incomplete**

After the first build, I reviewed the output against the requirements and found two file-upload behaviours were missing: attaching files *to an existing document* and importing content *into an open draft*. The AI had only implemented the simpler "upload file → create new document" flow. I directed it to add both missing features explicitly.

**The attachment delete button was invisible**

The AI styled the delete button with `opacity-0 group-hover:opacity-100`, meaning it only appeared on hover. On review, this was too hidden — users couldn't find the delete option without prior knowledge of the hover trick. I asked for it to be made always visible, and also requested multi-file upload and bulk delete at the same time, since the original single-file-only input was a real usability gap.

**A JSX parse error shipped in the initial component**

The `AttachmentsPanel` component contained literal double quotes (`"`) inside a JSX string — `"click "Attach file" to add one"` — which caused a Vite parse error at runtime. The AI had written it without escaping the inner quotes. I reported the error, the AI identified the cause and fixed it with HTML entities.

**Prisma 7 adapter path was a dead end**

The AI attempted to use the Prisma 7 `@prisma/adapter-libsql` approach for several iterations, each failing differently (`PrismaLibSQL is not a constructor`, then a `URL_INVALID` runtime error). Rather than continuing down that path, I let the AI try a few times before it made the right call to downgrade to Prisma 5. I would have intervened sooner in a production context.

**Architecture decisions were mine, not the AI's**

TipTap over Quill, SQLite over Postgres, JWT without refresh tokens, storing content as JSON rather than HTML — I made these choices upfront. The AI executed against them. When I gave it no constraint (e.g., test framework), it made a reasonable choice (Jest + Supertest) that I accepted.

---

## How I Verified Correctness, UX Quality, and Implementation Reliability

**Running the application manually**

Both servers were started during development and I navigated the actual UI. I logged in as Alice and Bob, created documents, shared between accounts, imported files, attached files, and deleted attachments. This is where the invisible delete button and missing import features were caught — not from code review, but from actually using the product.

**Reading the generated code before accepting it**

Each significant file was reviewed before moving on. For the backend routes, I checked that permission checks were present on every mutating endpoint, that error responses used the right status codes, and that file cleanup (unlinking temp files) happened in error paths as well as the happy path. For the frontend, I checked that the auth interceptor covered the right cases and that loading/error states were handled.

**Running the test suite**

`npm test` was run after every significant backend change. The 5 auth tests gave a fast signal that the core registration and login contract was intact after each refactor. They also confirmed the database connection was working correctly end-to-end.

**API smoke tests with `curl`**

After the server was running, the auth login, document list, share, attachment upload, and import endpoints were all called directly with `curl` to verify the JSON responses were correct before relying on the frontend to show them.

**TypeScript compilation as a correctness gate**

`npx tsc --noEmit` was run on both the frontend and backend after the new routes and components were added. This caught the Express 5 `string | string[]` param typing issue across all route files before it could cause silent runtime failures.

**Reviewing what the AI could not verify**

The AI cannot open a browser, so UX quality — whether the attachment panel was actually usable, whether the import button was easy to find, whether the share modal felt right — required manual assessment. I treated the AI's output as a first draft of the UI and adjusted based on what I saw, not what the AI described.

---

## Honest Assessment

AI meaningfully compressed the calendar time for this project. A working full-stack application with auth, rich-text editing, sharing, attachments, and tests would typically take 2–3 focused days. This was done in a single session.

The risk that came with that speed was over-trusting generated output. The invisible delete button, the JSX parse error, and the incomplete file upload features were all things that only became visible because I used the product rather than only reading the code. The AI wrote code that was syntactically correct and internally consistent — it just didn't match what the requirements actually asked for.

The practical lesson: AI is reliable at *producing* code and unreliable at *assessing* whether that code meets product intent. The verification loop — run it, use it, read it, test it — cannot be delegated.
