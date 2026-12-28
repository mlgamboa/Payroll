# Payroll

Payroll helps a small company's payroll administrator turn attendance records
and daily rates into semi-monthly payslips. The administrator reviews pay,
allowances and deductions before locking each pay period (a **cutoff**).
The app stores optional employee email addresses and includes them in payout
CSVs. It does not email payslips or transfer money. Migration 003 stops if
GCash numbers are present; back them up and clear them before migrating.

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
   npm run db:seed   # add missing admin and salary grades
   npm run dev
   ```

   Each run checks the configured admin username and Grade 1 (PHP 610),
   Grade 2 (PHP 695), and Grade 3 (PHP 700). Existing passwords and rates
   are preserved. For development only, `npm run db:seed -- --sample` also
   fills in missing fictional employees (SAMPLE-01 through SAMPLE-20) and
   their initial rates, even if other employees already exist.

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

`db:init` only applies pending migrations. Keep existing Umzug names and order
stable: `SequelizeMeta` uses them to track applied changes. Add new schema
changes as separate migrations with transactional `up` and `down` functions.
Initial defaults run once inside `001-initial`, not on every startup.

To undo **only the latest migration**, stop writes, confirm the database and
back it up. From `server/`, run e.g. `npm run db:rollback -- 008-rate-precision`.
The name must match the latest applied migration. Rollbacks refuse incompatible
data. They restore schema, not deleted records or old login tables. `002-payouts`
keeps current pay dates and overtime settings because their original values
cannot be inferred. Run `npm run db:init` to reapply pending changes.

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

1. Authorize the Vercel GitHub app for `mlgamboa/Payroll`. In HCP Terraform,
   create a CLI-driven workspace named `payroll-production` and set
   **Execution Mode to Local**. GitHub runs Terraform; HCP stores and locks
   state. Use a token with workspace state read/write and lock permissions.
   If you already have local state, back it up and migrate it from the original
   working directory with `terraform init -migrate-state -backend-config="organization=YOUR_ORG"`
   after authenticating to HCP. Verify the migrated resources before proceeding.
   Import any existing unmanaged Vercel project rather than provisioning it twice.
2. In GitHub **Settings > Environments**, create `production`, restrict deployment
   to the `main` branch (not tags), and configure these environment values:

   | Kind | Name | Value |
   | --- | --- | --- |
   | Secret | `TF_API_TOKEN` | HCP Terraform token |
   | Secret | `VERCEL_API_TOKEN` | Vercel token scoped to the target team |
   | Secret | `PAYROLL_DATABASE_URL` | Existing production Neon branch's pooled URL |
   | Variable | `TF_CLOUD_ORGANIZATION` | HCP organization name |
   | Variable | `VERCEL_TEAM_ID` | Target Vercel team ID |
   | Variable | `CREDENTIAL_VERSION` | Start at `1` or the current deployed version |

3. Once merged, open **Actions > [Terraform Production](./.github/workflows/terraform.yml)
   > Run workflow** on `main`. Leave `reviewed_plan` blank. Review the plan in
   the logs (first deployment: only the project and environment variable).
   Run again on `main` with the review code from the first run's summary. The
   workflow checks the commit, target, credential version and rendered plan
   before applying the fresh saved plan. Deletes and replacements are blocked.
   The code checks for changes, not reviewer identity; configure environment
   reviewers for independent approval. PR validation needs no production secrets.

4. In a separate shell, run `npm ci` in `server/`. Inject the **direct**
   (non-pooled) Neon URL as `PAYROLL_DATABASE_URL` from your secret manager.
   Confirm the target database, then apply migrations:

   ```sh
   npx --no-install tsx config/init-db.config.ts
   ```

   For initial setup only, inject `ADMIN_USERNAME` and `ADMIN_PASSWORD`
   and seed the admin and default salary grades:

   ```sh
   npx --no-install tsx config/seed.config.ts
   ```

   Close this shell afterward. These commands skip the local `.env`.

5. Deploy `main` after provisioning and migration. Redeploy if Vercel built
   before the secret was created. Check `/api/health`, then sign in to
   verify database access.

### Secrets and rotation

Vercel receives only the pooled `PAYROLL_DATABASE_URL` as a production
secret. The ephemeral, write-only URL is not in the plan or review code.
Whenever it changes, update `PAYROLL_DATABASE_URL` and increment
`CREDENTIAL_VERSION` together in GitHub, then plan, apply and redeploy. Never use a `VITE_`
prefix for secrets. The existing login limiter is per function instance,
not a shared limit across instances.

## Running a payroll

1. In Employees, select Add employee to enter a department and daily rate.
   Search by name or number and filter by department to edit existing records.
2. Add any holidays for the period. Use the calendar button or type dates
   by segment. Attendance times use hour, minute, and AM/PM segments;
   use the arrow keys to move between segments or adjust a value.
3. Record attendance per date. For Present, late minutes combine arrival after
   shift start and departure before shift end. A missing punch adds nothing;
   extra time never offsets missed minutes. Enter minutes to override or clear
   to recalculate. Half and custom days use manual late minutes. Paid leave pays
   one day at the daily rate. Search narrows the view only. Save attendance saves
   the whole day, including hidden rows. Dates in a finalized cutoff are read-only.
4. Create a pay period (11th–25th or 26th–10th). Enter each employee's
   allowance totals and deductions for those work dates. Payroll calculates
   overtime from recorded OT hours; do not add it again as an allowance.
5. Review both dates and totals, finalize, then select salary or allowance
   to print slips or download the corresponding payout CSV. Blank dates default
   to five days after cutoff and five days after salary respectively. Previously
   finalized single-payment cutoffs retain their combined slips and CSV.

## Computation

- Basic pay = days worked (half day = 0.5) × daily rate. Custom days use
  regular minutes divided by configured minutes per day. Exclude overtime
  and enter lateness manually for custom days only if not already deducted.
- Paid leave = leave days × daily rate, with no late, overtime or holiday premium
- Late deduction = daily rate ÷ paid hours × late minutes ÷ 60, unless the
  employee is exempt
- Overtime = daily rate ÷ paid hours × overtime hours × overtime multiplier.
  On a holiday the multiplier is holiday multiplier × holiday overtime premium
  (1.3 × 1.3 = 1.69 special, 2 × 1.3 = 2.60 regular).
- Holiday premium = (days worked × daily rate − late amount) × (holiday
  multiplier − 1), so it covers hours actually worked, even for late-exempt staff
- Employees marked "No holiday premium or overtime" get neither.
- Salary = basic + leave − late + holiday − deductions
- Allowance payout = allowances + overtime
- Net pay = salary + allowance payout

Lines are rounded to centavos for display; salary and allowance payouts are
rounded once from unrounded amounts, so lines may differ from a payout by ₱0.01.
Daily rates keep four decimals; enter a monthly rate to fill monthly ÷ 26.

Absences are not deducted again. Migration 002 changes the old overtime
multiplier of 1 to 1.25 (125%) and preserves other values. Confirm the
setting before paying. SSS, PhilHealth, Pag-IBIG, and 13th month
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
