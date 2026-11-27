# Routine CRM — Frontend

Web application for Routine CRM built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS**, and **SignalR**, supporting full **English (`LTR`)** and **Arabic (`RTL`)** localization.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling & UI:** Tailwind CSS v4, Radix UI, Lucide Icons, Recharts, TanStack Table, Tiptap, dnd-kit
- **Forms & Validation:** React Hook Form + Zod
- **Real-Time:** `@microsoft/signalr`
- **Testing:** Vitest (component/unit) + Playwright (E2E)

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation & Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local

# 3. Start the development server (Webpack)
npm run dev
```

The app starts at `http://localhost:3000`.

> **Note:** `npm run dev` intentionally uses `next dev --webpack`. Keep development on `npm run dev`.

## Environment Variables

Copy `.env.example` to `.env.local` and adjust if needed:

| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_MOCK_MODE` | `false` | Real API mode is the default. Set to `true` only for explicit local mock/demo mode. |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | Base API path (proxied via `next.config.ts` to `ROUTINE_BACKEND_URL`). |
| `NEXT_PUBLIC_REALTIME_URL` | `/hubs/realtime` | SignalR hub path (same-origin proxy by default). |
| `ROUTINE_BACKEND_URL` | `http://127.0.0.1:8000` | Server-side rewrite target for `/api/v1/*` and `/hubs/realtime/*`. |

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start local development server (`next dev --webpack`) |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run test:components` | Run Vitest unit & component tests |
| `npx tsc --noEmit` | Run TypeScript type check |

## Project Structure

```text
frontend/
├── public/              # Static assets
├── src/
│   ├── app/             # Next.js App Router pages (CRM modules, /settings/*, /super-admin/*)
│   ├── components/      # Reusable UI, CRM, Settings, Reports, and Super Admin components
│   ├── hooks/           # Auth, permissions, real-time, saved views, and layout hooks
│   ├── lib/             # HTTP client, auth transport, i18n dictionaries, and utilities
│   ├── services/        # Typed API service layer per module
│   ├── mock/            # Optional local demo mode (opt-in only)
│   └── types/           # Shared TypeScript interfaces
├── next.config.ts       # API/SignalR rewrites & security headers (CSP, HSTS, etc.)
└── package.json
```
