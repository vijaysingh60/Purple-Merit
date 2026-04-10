## Supabase Setup (Backend)

1. Copy env template:
   - `cp .env.example .env`
2. In `.env`, replace:
   - `<PROJECT-REF>`
   - `<PASSWORD>`
   - `<REGION>`
3. Keep:
   - `DATABASE_URL` as the Supabase **pooler** URL (`:6543`, `pgbouncer=true`)
   - `DIRECT_URL` as the Supabase **direct** URL (`db.<project-ref>.supabase.co:5432`)

### Run Prisma

- Generate client:
  - `npm run db:generate`
- Push schema:
  - `npm run db:push`

If `db:push` fails, verify your Supabase project is active and your database password is correct.
