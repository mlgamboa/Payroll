# Payroll

Payroll application starter with a React, Vite, and TypeScript frontend, an
Express and TypeScript API, and PostgreSQL for local development.

## Requirements

- Node.js 22 or newer and npm
- Docker with the Docker Compose plugin

## Getting started

1. Copy `.env.example` to `.env` and adjust the local database credentials if
   needed.
2. Start PostgreSQL:

   ```sh
   docker compose up -d db
   ```

3. In one terminal, install and start the API:

   ```sh
   cd server
   npm install
   npm run dev
   ```

4. In another terminal, install and start the frontend:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The Vite development server proxies `/api` requests to the API at
`http://localhost:3000`. The API health endpoint is `GET /api/health`.

PostgreSQL is exposed on `localhost:5432` by default. The API currently has a
health endpoint; database-backed application behavior can be added as the
project develops.
