# STACKCRAFT Studio — full-stack deployment

This repository is the STACKCRAFT website plus its first-party admin/CRM backend.

## Architecture
- Public website: static HTML/CSS/JS served by Netlify.
- Backend: Netlify Function at `/api/*`.
- Database and authentication: Supabase PostgreSQL + Supabase Auth.
- One origin: frontend and API use the same Netlify domain.
- No Supabase secret key is stored in this repository or browser code.

## Required repository structure
`public/` contains the existing public website, brand assets, and the Temerario MP4/poster.
`netlify/functions/api.js` contains the server-side API.
`supabase/schema.sql` is the complete idempotent schema setup for the existing project.
`supabase/migrations/202612300001_stackcraft_crm.sql` is the same migration for source control.

## Supabase setup
1. Open your existing `stackcraft-studio` Supabase project.
2. Open SQL Editor and run the full contents of `supabase/schema.sql`. It preserves the existing `inquiries` table and adds clients, projects, milestones, payments, and contracts.
3. In Authentication > Users, create your private admin user.
4. In SQL Editor, assign the admin role to that exact email (replace the email before running):
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
       || '{"role":"stackcraft_admin"}'::jsonb
   where email = 'YOUR_ADMIN_EMAIL';
   ```
   Verify exactly one row was updated. Do not assign this role to public users.
5. In Project Settings > API Keys, copy the Project URL and Publishable key. Create/copy a Secret key for server use.

## Netlify setup
Connect this GitHub repository to the Netlify site you want to deploy. Configure:
- Branch: `main`
- Base directory: blank
- Build command: `npm run build`
- Publish directory: `public`
- Functions directory: `netlify/functions`

Add these environment variables in Netlify (same value for all deploy contexts):
- `SUPABASE_URL` = Supabase Project URL
- `SUPABASE_ANON_KEY` = Supabase Publishable key (`sb_publishable_...`)
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase Secret key (`sb_secret_...`)

The third variable must be marked Secret and used only by Netlify Functions. Never add it to `public/`, frontend JavaScript, GitHub, `.env.example`, or screenshots. Do not put a `VITE_` prefix on it.

Trigger a new deploy after adding variables.

## API routes
Public:
- `GET /api/health`
- `POST /api/inquiries`

Admin (requires Supabase Auth user with `app_metadata.role = stackcraft_admin`):
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/admin/overview`
- `GET /api/admin/inquiries`
- `PATCH /api/admin/inquiries/:id`
- `POST /api/admin/inquiries/:id/convert` (creates client, project, and 40/30/30 milestones)
- `GET|POST /api/admin/clients`
- `GET|POST /api/admin/projects`
- `PATCH /api/admin/projects/:id`
- `POST /api/admin/projects/:id/payments`
- `GET /api/admin/payments`
- `POST /api/admin/payments/:id/verify`
- `POST /api/admin/payments/:id/reject`
- `GET|POST /api/admin/quotations`
- `PATCH /api/admin/quotations/:id`
- `GET|POST /api/admin/contracts`
- `PATCH /api/admin/contracts/:id`

## Current admin functionality
- Admin login with an HttpOnly, Secure, SameSite cookie.
- Overview totals, inquiries, clients, projects, payment ledger, payment verification, quotations, and contract drafts/statuses.
- Inquiry conversion creates a client and project with 40/30/30 milestones.
- Payment records start as pending verification; admin verification is required.

## Local development
```bash
npm install
cp .env.example .env
# Fill .env locally; never commit it.
npm run dev
```

## Important security and production notes
- Supabase RLS is enabled on all CRM tables and no browser policies are created. The browser cannot query these tables directly.
- The service/secret key is only read by the Netlify Function at runtime.
- Add Cloudflare Turnstile or another anti-spam control to the public inquiry form before heavy public traffic.
- Set up database exports/backups and test restore procedures; do not treat a free-tier project as a backup plan.
- Contracts are stored as draft terms in the database; this starter does not provide legally reviewed e-signatures or automated PDF signing.
- Payment verification is an internal ledger action, not a payment gateway. It does not charge cards or verify bank transfers automatically.
- Secure client file uploads/client portal, automated email notifications, invoice PDF generation, and a full audit log are not implemented in this release. Quotation records are managed in the admin dashboard, but automatic branded PDF generation/email delivery is not included.

## Files included and intentionally not included
- The supplied Temerario MP4 is included in `public/assets/` and embedded on the Selected Work page.
- The exact original STACKCRAFT geometric SVG from the supplied source archive is preserved.
- No real Supabase credentials are included. `.env.example` contains placeholders only.


## Deployment layout
The repository root is the project root. In Netlify set Base directory and Package directory to blank, Build command to `npm run build`, Publish directory to `public`, and Functions directory to `netlify/functions`. Do not set the base directory to `Stackcraft` when the contents of this folder are committed at repository root.

## Portfolio media
The complete STACKCRAFT Temerario showcase media pack is included under `public/assets/` (film, poster, gallery images and logo variants). The original showcase source materials are retained under `temerario-showcase-reference/`; the main website integrates the film and visual assets into its own navigation and styling.


## Latest website revision
- Added the founder profile to About and linked the personal portfolio: https://ishaanrandhawa-portfolio.netlify.app/
- Refined the Selected Work page to avoid repeated poster/gallery tiles and show the available web and creative showcase assets.
- Kept the pricing guide, service pages, contact details, WhatsApp links, original geometric SVG logo, Temerario film/posters, and existing Netlify Functions/Supabase CRM starter.
- Founder bio is limited to professional details supported by the supplied CV.
\n\n## Reviews feature\nRun `supabase/migrations/202612310001_reviews.sql` in the Supabase SQL Editor. Public submissions are stored as `PENDING`; only rows changed to `APPROVED` appear on `/reviews.html`. The current public API does not expose review moderation in the admin dashboard, so approve/reject rows in Supabase Table Editor for now.\n