# Interview Meter

Interview Meter is an AI-powered decision engine for job seekers.  
It helps candidates decide **where to apply**, **why they may be shortlisted or rejected**, and **what to improve before applying**.

The core philosophy is:

> Stop applying to everything. Apply to the roles you can actually win.

## Why This Exists

Most job tools optimize for one of these:

- apply more jobs
- improve resume formatting
- track applications

Interview Meter focuses on a missing layer: **decision intelligence**.

For each role, it gives:

- shortlist probability score and band
- explainable strengths and risks
- exact improvement actions
- shareable report links

## Key Features

- **Resume ingestion**
  - PDF and TXT parsing
  - text extraction into analysis flow
- **Role ingestion**
  - paste job description directly
  - import from URL (best effort extraction)
  - discover jobs from provider APIs
- **Multi-source job discovery**
  - Adzuna + The Muse normalization pipeline
  - consistent card format for importing into analysis
- **AI + deterministic analysis**
  - deterministic baseline scoring for reliability
  - optional OpenAI enhancement for richer reasoning
  - configurable agent modes:
    - `conservative`
    - `balanced`
    - `aggressive`
  - optimization focus controls:
    - ATS optimization
    - interview conversion
    - salary positioning
    - leadership signal
- **Performance and resilience**
  - in-memory API response cache
  - request rate limiting on critical routes
  - graceful fallback if providers/keys are unavailable
- **Persistence and sharing**
  - local-first report storage
  - cloud sync (Postgres first, Supabase fallback)
  - public share links: `/share/{id}`

## Product Flow

1. Upload resume or paste resume text
2. Import/discover/select a job
3. Run analysis
4. Review:
   - score band
   - fit breakdown
   - shortlist/rejection reasons
   - concrete improvements
5. Save and share report

## Tech Stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS
- **Backend:** Next.js Route Handlers
- **AI:** OpenAI API (optional, with deterministic fallback)
- **Storage:** PostgreSQL (primary), Supabase API (fallback)
- **Runtime:** Node.js

## Project Structure

```text
src/
  app/
    api/
      analyze/
      jobs/search/
      job-from-url/
      save-analysis/
      report/[id]/
    share/[id]/
  components/
    interview-reality-check.tsx
    shared-report-view.tsx
  lib/
    ai-analysis.ts
    analyzer.ts
    analysis-cache.ts
    agent-config.ts
    job-ingestion.ts
    postgres.ts
    supabase.ts
    rate-limit.ts
```

## Getting Started

### 1) Install

```bash
npm install
```

### 2) Configure environment

```bash
cp .env.example .env.local
```

### 3) Start development server

```bash
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

All variables are listed in `.env.example`.

### Core

- `OPENAI_API_KEY` - enables AI-enhanced analysis
- `OPENAI_MODEL` - default is `gpt-4.1-mini`
- `DATABASE_URL` - Postgres connection string (recommended primary backend)

### Analysis Optimization

- `ANALYZE_RATE_LIMIT_PER_MINUTE` - rate limit for `/api/analyze`
- `ANALYSIS_CACHE_TTL_MS` - in-memory cache TTL for repeated analysis payloads

### Job Ingestion

- `JOB_SEARCH_RATE_LIMIT_PER_MINUTE` - rate limit for `/api/jobs/search`
- `JOB_INGEST_TIMEOUT_MS` - provider request timeout in ms
- `ADZUNA_APP_ID`
- `ADZUNA_APP_KEY`
- `ADZUNA_COUNTRY` - defaults to `us`
- `THE_MUSE_API_KEY`

### Supabase (optional fallback path)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

If keys are missing, the app still functions in deterministic/local mode with graceful degradation.

## Storage Strategy

### Preferred: Direct Postgres

Set `DATABASE_URL`.  
The app auto-creates `analyses` table on first write.

### Optional: Supabase API path

Run `supabase/schema.sql`, then set Supabase env vars.

## API Routes

- `POST /api/analyze`
  - analyze resume + role
  - returns score, reasons, improvements, latency, cache status
- `POST /api/jobs/search`
  - fetch jobs from Adzuna + The Muse
  - returns normalized job cards and provider warnings
- `POST /api/job-from-url`
  - attempts to fetch and extract role content from external job URL
- `POST /api/save-analysis`
  - persists analysis (Postgres first, then Supabase fallback)
- `GET /api/report/[id]`
  - retrieves shareable report by id

## Deployment (Vercel)

1. Create Vercel project from this repository
2. Add environment variables in Vercel project settings
3. Deploy
4. Verify:
   - `/` loads
   - `/api/analyze` responds
   - report save/share works

## Security Notes

- Never commit `.env.local` or raw keys
- Rotate keys immediately if exposed
- Use service role keys server-side only
- Keep publishable/anon keys separate from privileged keys

## Roadmap

- auth and user accounts
- billing and plan limits
- analytics and observability
- model evaluation pipeline
- recruiter-side feedback loop

## License

No license file has been added yet.  
If you plan to open-source publicly, add one (MIT is common for hackathon projects).
