# Payroll

Semi-monthly payroll for a small company: a React, Vite, and TypeScript
frontend, an Express and TypeScript API, and PostgreSQL.

## Requirements

- Node.js 22 or newer and npm
- Docker with the Docker Compose plugin

## Getting started

1. Copy `.env.example` to `.env` (required). Set `ADMIN_USERNAME` and an
   `ADMIN_PASSWORD` of at least 10 characters, and adjust the database
   credentials if needed.
2. Start PostgreSQL:

   ```sh
   docker compose up -d db
   ```

3. In one terminal, install and start the API:

   ```sh
   cd server
   npm install
   npm run db:init   # apply migrations
   npm run db:seed   # create the admin account
   npm run dev
   ```

   To try the app with 20 fictional employees, use
   `npm run db:seed -- --sample`.

4. In another terminal, install and start the frontend:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The Vite development server proxies `/api` requests to the API at
`http://localhost:3000`. The API health endpoint is `GET /api/health`.

PostgreSQL is exposed on `localhost:5432` by default.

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

To run `npm test` from `server`, export the PostgreSQL connection variables
with `POSTGRES_DB` pointing to an existing database ending in `_test`. The API
test **erases everything** in that database.
