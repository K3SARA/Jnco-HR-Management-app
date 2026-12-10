# J&co. HR & Management

HR portal and staff self-service portal for J&co. Software Solutions.

- **HR admin**: employees, attendance, leave approvals, payroll and payslip release, tasks, HR register.
- **Staff portal**: check in / check out, assigned tasks (status changes sync to HR live), leave calendar, payslip download.

**Stack:** React + Vite frontend, Express API (`server/`), PostgreSQL. The server serves both the API (`/api`) and the built web app. Changes reach every open browser in real time over Server-Sent Events.

## Deploy on Railway

1. **Create the project.** In Railway: *New Project → Deploy from GitHub repo* → pick this repository.
2. **Add Postgres.** In the project: *+ Create → Database → PostgreSQL*.
3. **Set variables** on the app service (*Variables* tab):

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference variable; this links to the database) |
   | `JWT_SECRET` | a long random string, e.g. the output of `openssl rand -hex 32` |
   | `ADMIN_USERNAME` | HR admin username for the first sign-in (default `admin`) |
   | `ADMIN_PASSWORD` | HR admin password for the first sign-in |
   | `APP_TIMEZONE` | `Asia/Colombo` (default) |
   | `SEED_DEMO_DATA` | `false` to start with an empty workspace, `true` (default) to load demo data |

4. **Expose it.** App service → *Settings → Networking → Generate Domain*.
5. **Deploy.** Railway runs `npm run build` then `npm start` (see `railway.json`). On first start the server creates the tables, the HR admin login and, unless `SEED_DEMO_DATA=false`, the demo data. Later deploys keep all data.
6. **Sign in** at the generated URL using **HR Admin** and the `ADMIN_*` credentials. Then change the password under **Company & Settings → HR Admin Login**.

`ADMIN_USERNAME` / `ADMIN_PASSWORD` are read only when the database has no admin yet. After that, change the login in Settings, not in the variables.

**Keep the service at 1 replica.** Live sync is handled in the server's memory, so with several replicas a change made on one would not reach browsers connected to another.

## Local development

You need Node 22+ and a Postgres database (local install, Docker, or a Railway database's public URL).

```bash
npm install
cp .env.example .env        # set DATABASE_URL etc.
npm run dev:server          # API on http://localhost:3001
npm run dev                 # web app on http://localhost:5173 (proxies /api to the server)
```

Production-style run: `npm run build && npm start` (serves everything on `PORT`, default 3001).

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | (required) | Postgres connection string |
| `JWT_SECRET` | random per start | Signs login tokens. **Set it in production**, otherwise everyone is signed out on each deploy. |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `admin` / `admin123` | First-start HR admin login |
| `APP_TIMEZONE` | `Asia/Colombo` | Timezone for "today", check-in times and the late cutoff |
| `LATE_AFTER` | `09:00` | Check-ins after this local time are marked Late |
| `SEED_DEMO_DATA` | `true` | Load demo data on first start |
| `TOKEN_TTL` | `12h` | Longest a sign-in can last (the app also signs users out after 10 minutes of inactivity) |
| `PGSSL` | auto | Force TLS for Postgres on (`true`) or off (`false`) |
| `PORT` | `3001` | Set automatically by Railway |

## Security notes

- Passwords are hashed with bcrypt. They are never sent back to the browser, and HR cannot view them, only reset them.
- Staff receive only their own records. Released payslips are visible to their owner only.
- Changing or removing a staff member's login signs them out on every device.
- Users are signed out after 10 minutes without activity. A sign-in lasts only for the browser tab: opening the link fresh always shows the login page.
- After 10 failed sign-ins for the same username and IP, sign-in is blocked for 15 minutes.
- **Reset to Demo Data** (Settings) permanently deletes all workspace data. It keeps only the HR admin login.
