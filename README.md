# Tradelly Lite

A small MVP for trade teams (plumbers, electricians, installers) to run jobs, quotes, invoices and timesheets in one place.

## What's in it

- Job board with job detail, team chat and customer chat
- Quotations, sales orders and invoices, plus a simple accounting dashboard
- Timesheets with a calendar and reminders
- Team settings, roles and a super-admin view
- Work in progress: a voice assistant on the Gemini Live API (`hooks/useLiveAssistant.ts`). It streams microphone audio to the model and declares two tools, `createJob` and `listJobs`. It is not wired into the app yet: the tools still point at a mock store that isn't in this repo.

## Stack

- React 19, TypeScript, Vite
- Supabase (Postgres, auth, row-level security). The schema is in `supabase/migrations`.
- Google Gemini (`@google/genai`) for the voice assistant prototype

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your GEMINI_API_KEY and Supabase URL and anon key
npm run dev
```

## How it was built

Built with Google AI Studio.
