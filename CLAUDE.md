# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# First-time setup (installs deps, generates Prisma client, runs migrations)
npm run setup

# Development (Turbopack, port 3000)
npm run dev

# Run all tests
npm test

# Run a single test file
npx vitest run src/components/chat/__tests__/ChatInterface.test.tsx

# Reset database
npm run db:reset

# Regenerate Prisma client after schema changes
npx prisma generate

# Run a new migration
npx prisma migrate dev --name <migration_name>
```

## Architecture

UIGen is a Next.js 15 App Router app where users describe React components in a chat, Claude generates them via tool calls, and a live preview renders the result — all without writing files to disk.

### Request flow

1. User sends a chat message → `POST /api/chat` ([src/app/api/chat/route.ts](src/app/api/chat/route.ts))
2. Route reconstructs a `VirtualFileSystem` from the serialized file state sent with the request
3. `streamText` (Vercel AI SDK) calls Claude with two tools: `str_replace_editor` and `file_manager`
4. Claude uses those tools to create/edit files inside the `VirtualFileSystem`
5. The streaming response is consumed by the client; tool call results are dispatched through `FileSystemContext.handleToolCall`, which mutates the in-memory VFS and triggers a React re-render
6. `PreviewFrame` picks up the updated VFS, runs all JS/JSX/TS/TSX through Babel (client-side via `@babel/standalone`), builds a browser import map with blob URLs, and renders the result in an `<iframe>`
7. On `onFinish`, if the user is authenticated and a `projectId` exists, the full message history and serialized VFS are persisted to SQLite via Prisma

### Virtual File System

`VirtualFileSystem` ([src/lib/file-system.ts](src/lib/file-system.ts)) is an in-memory tree. It is the single source of truth for generated code. It is never written to disk. Between the server and client it is serialized as `Record<string, FileNode>` (plain objects, no `Map`). On the client it lives inside `FileSystemContext`.

- **Server side**: a fresh `VirtualFileSystem` is reconstructed per request from `req.json().files`
- **Client side**: `FileSystemContext` wraps the VFS and exposes typed methods; components never touch the VFS directly

### AI provider

`getLanguageModel()` ([src/lib/provider.ts](src/lib/provider.ts)) returns `anthropic("claude-haiku-4-5")` when `ANTHROPIC_API_KEY` is set, or a `MockLanguageModel` otherwise. The mock streams hardcoded tool calls so the app is fully functional without an API key.

### Preview rendering

`PreviewFrame` ([src/components/preview/PreviewFrame.tsx](src/components/preview/PreviewFrame.tsx)) calls `createImportMap` + `createPreviewHTML` from [src/lib/transform/jsx-transformer.ts](src/lib/transform/jsx-transformer.ts). The transformer:
- Compiles JSX/TSX via Babel standalone in the browser
- Creates blob URLs for each file and wires them into a native ES import map
- Resolves `@/` path aliases and third-party packages via `esm.sh`
- The iframe entry point is always `/App.jsx` (required by the generation prompt)

### Database

The schema is defined in [prisma/schema.prisma](prisma/schema.prisma) — reference it whenever you need to understand the structure of data stored in the database. The database is SQLite (`prisma/dev.db`). Two models: `User` (email + hashed password) and `Project` (stores `messages` as a JSON string and `data` — the serialized VFS — as a JSON object). `userId` on `Project` is optional to support anonymous sessions.

### Auth

JWT-based, cookie-stored (`auth-token`, 7-day expiry). Users can use the app anonymously; anonymous work is tracked in `sessionStorage` via `anon-work-tracker.ts` and can be saved to a project after sign-up. Projects are only persisted for authenticated users.

### Key conventions

- **Every generated project must have `/App.jsx`** as its root export — the system prompt and preview both rely on this
- **Local imports inside generated code use `@/` alias** (e.g. `@/components/Button`), not relative paths
- **No HTML files** — the preview iframe is constructed programmatically; Claude should never generate `.html` files
- **Tailwind CSS only** — the system prompt instructs Claude to style exclusively with Tailwind, not inline styles
- UI primitives live in `src/components/ui/` (shadcn/ui pattern via `components.json`)
- **Comments**: use sparingly — only comment complex or non-obvious code
