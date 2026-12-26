# Payroll

Payroll helps a small company's payroll administrator turn attendance records
and daily rates into semi-monthly payslips. The administrator reviews pay,
allowances and deductions before locking each pay period (a **cutoff**).
The app exports a GCash CSV for payout; it does not transfer money.

[Local setup](#run-locally) · [Deployment](#deploying-to-vercel-and-neon) ·
[Payroll workflow](#running-a-payroll) · [Calculation rules](#computation) ·
[Tests](#tests)

## Technology and code layout

| Component | Technology | Where to start |
| --- | --- | --- |
| Web interface | React, TypeScript, Vite, React Router | [Pages](./client/src/pages/) and [API client](./client/src/services/api.service.ts) |
| API | Node.js, Express, TypeScript, Zod, Argon2 | [Routes](./server/src/routes.ts) and [payroll calculator](./server/src/services/payroll-calculator.service.ts) |
| Data | PostgreSQL, Sequelize models, Umzug migrations | [Models](./server/config/models/) and [migrations](./server/config/migrations/) |
| Local database | PostgreSQL 17 in Docker Compose | [Compose configuration](./docker-compose.yml) |
| Production | Terraform, Vercel static hosting and Functions, Neon PostgreSQL | [Infrastructure](./terraform/main.tf) and [routing](./vercel.json) |

## Run locally

Use Node.js 22.12+ on the 22.x line to match production, npm, and Docker
with the Compose plugin. Only PostgreSQL runs in Docker. You don't need
Terraform or cloud credentials. Start both terminals at the repository root.

1. **Configure local credentials.** On a fresh checkout, run:

   ```sh
   cp .env.example .env
   ```

   Edit `.env` and set `ADMIN_USERNAME` and `ADMIN_PASSWORD` (at least
   10 characters). Keep the `POSTGRES_*` defaults for local use or change
   `POSTGRES_PORT` if port 5432 is busy. Leave `PAYROLL_DATABASE_URL` unset:
   it overrides the local database settings. Never commit `.env`.

2. **Start PostgreSQL** and wait for its health check:

   ```sh
   docker compose up -d --wait db
   ```

3. **Terminal 1: initialize the database and run the API.**

   ```sh
   cd server
   npm ci
   npm run db:init   # apply migrations
   npm run db:seed   # create the admin account
   npm run dev
   ```

   To add 20 fictional employees to an empty employee table, use
   `npm run db:seed -- --sample` instead of `npm run db:seed`.
   Re-running the seed does not change an existing admin's password.

4. **Terminal 2: run the frontend.**

   ```sh
   cd client
   npm ci
   npm run dev
   ```

5. **Sign in** at the URL Vite prints (usually <http://localhost:5173>)
   with the admin credentials you seeded. Vite proxies `/api` to Express
   on port 3000. [API health](http://localhost:3000/api/health) should
   return `{"status":"ok"}`. Signing in also checks database access.

**Stop and restart:** Press Ctrl+C in both terminals, then run
`docker compose stop db` from the root. The database volume persists.
Next time, start PostgreSQL and run `npm run dev` in each package.
Run `npm ci` after dependency changes and `npm run db:init` in `server/`
when new migrations land.

## Deploying to Vercel and Neon

[Terraform](./terraform/main.tf) connects one Vercel project to an existing
Neon database. The Vite site and Express function use the same
origin so `/api` requests keep the session cookie. Docker remains local.
Check plan eligibility before using Vercel Hobby for company payroll.

### What happens on a push

- **Application changes:** Once connected, pushes to `main` trigger a
  production deployment. Vercel runs `npm ci` and `npm run build` for
  both packages. It serves `client/dist` and routes `/api/*` to
  [the function](./api/payroll.mjs), which imports the compiled
  [Express app](./server/src/app.ts). Other browser routes fall back to
  `index.html` so React Router can handle direct links.
- **Preview deployments:** Other branches can preview the UI. The API
  intentionally fails to start without a database URL. Never connect a
  preview to production payroll data.
- **Infrastructure and schema changes:** A push does **not** run Terraform
  or migrations. Review and apply infrastructure changes separately. For
  schema changes, coordinate the migration with the release so the deployed
  API remains compatible with the database.

### First deployment

1. Install Terraform >= 1.11 and < 2.0 and authorize the Vercel GitHub app for
   `mlgamboa/Payroll`. Use a trusted checkout of the deployment code.
2. In `terraform/`, copy `terraform.tfvars.example` to `terraform.tfvars`
   and enter your Vercel team ID. Inject `VERCEL_API_TOKEN` and
   `TF_VAR_payroll_database_url` (the existing production branch's **pooled**
   Neon URL) from your secret manager for both plan and apply. Keep secrets
   out of tfvars. The URL is ephemeral and the Vercel input is write-only.
3. **Review the plan before applying.** If previous state tracks
   `neon_project.payroll`, stop and detach it from Terraform management
   before applying. Do not approve a plan that destroys the Neon project.
   Use an encrypted, access-controlled backend for shared deployments.
   The default local backend writes plaintext state; use only on private
   encrypted storage. Never share state, saved plans or debug logs.

   ```sh
   umask 077
   terraform init
   terraform validate
   terraform plan
   terraform apply
   ```

4. In a separate shell, run `npm ci` in `server/`. Inject the **direct**
   (non-pooled) Neon URL as `PAYROLL_DATABASE_URL` from your secret manager.
   Confirm the target database, then apply migrations:

   ```sh
   npx --no-install tsx config/init-db.config.ts
   ```

   For initial setup only, inject `ADMIN_USERNAME` and `ADMIN_PASSWORD`
   and create the admin:

   ```sh
   npx --no-install tsx config/seed.config.ts
   ```

   Close this shell afterward. These commands skip the local `.env`.

5. Deploy `main` after provisioning and migration. Redeploy if Vercel built
   before the secret was created. Check `/api/health`, then sign in to
   verify database access.

### Secrets and rotation

Vercel receives only the pooled `PAYROLL_DATABASE_URL` as a production
secret. When the URL changes, update `TF_VAR_payroll_database_url`, increment
`credential_version` in tfvars, apply and redeploy. Never use a `VITE_`
prefix for secrets. The existing login limiter is per function instance,
not a shared limit across instances.

## Running a payroll

1. In Employees, select Add employee to enter a department and daily rate.
   Search by name or number and filter by department to edit existing records.
2. Add any holidays for the period.
3. Record attendance per date (shift, time in, overtime). Search narrows the
   view only. Save attendance saves the whole day, including hidden rows.
4. Create a cutoff (11th–25th, or 26th–10th) and add allowances, deductions,
   and cash advance repayments.
5. Review the figures, finalize, then print payslips or download the GCash CSV.
   Finalized cutoffs cannot be changed.

## Computation

- Basic pay = days worked (half day = 0.5) × daily rate
- Late deduction = daily rate ÷ paid hours × late minutes ÷ 60, unless the
  employee is exempt
- Overtime = daily rate ÷ paid hours × overtime hours × overtime multiplier
- Holiday premium = days worked × daily rate × (holiday multiplier − 1)
- Net pay = basic − late + overtime + holiday + allowances − deductions

Absences are not deducted again. The overtime multiplier defaults to 1 (100%);
Philippine labor law generally requires at least 1.25 on ordinary days, so
confirm this setting before paying. SSS, PhilHealth, Pag-IBIG, and 13th month
pay are not computed; enter them as manual items.

## API

All routes are listed in `server/src/routes.ts`. `POST /api/login` accepts
`userName` and `password` and sets an eight-hour HttpOnly `payroll_session`
cookie; data routes require an admin session. Five failed logins within 15
minutes are rate limited. Set `NODE_ENV=production` and use HTTPS in
production to enable Secure cookies.

## Tests

[GitHub Actions CI](./.github/workflows/ci.yml) runs on pull requests targeting
`main` and pushes to `main`. After the first successful run, require **Frontend
Build**, **Backend Build**, **API Tests** and **Terraform Validate** in the
`main` ruleset. API Tests runs the full server suite against disposable
PostgreSQL. CI needs no production secrets and never applies Terraform.

Run the calculation tests without a database from the repository root:

```sh
cd server
npx --no-install tsx --test test/payroll-calculator.test.ts
```

**The API test erases everything in its target database.** For the full
suite, unset `PAYROLL_DATABASE_URL` and export the local `POSTGRES_*` variables
with `POSTGRES_DB` pointing to an existing database ending in `_test`. The API
test must use a disposable database, not your development database.
Run `npm test` from `server/`; it does not load `.env` automatically.
