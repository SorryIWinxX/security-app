# Job board

A job board in Spanish. People search, apply and follow each application; companies publish openings
and choose among the people who applied; and an admin creates the companies and manages the site.

React + MUI, NestJS + TypeORM, MySQL.

## Run it

You need Docker and Node.js. The first run creates `.env` with random secrets, and later
runs add the ones an older `.env` lacks.

```bash
npm start            # http://localhost:3000, with the sample data loaded
npm run demo:users   # in another terminal: the emails and passwords to log in
```

| Account | Role | Can |
| --- | --- | --- |
| `dana@example.com` | `admin` | create, edit and suspend companies, close any opening, suspend applicants, reset the sample data |
| `dental@example.com`, `techos@example.com` | `company` | publish and close their own openings, and decide on who applied to them |
| `lucia@example.com` | `candidate` | apply, follow and withdraw, edit or delete their profile |

The passwords exist only in your `.env`. After changing one there, start again to apply it.

With the app running, in another terminal:

```bash
npm run seed       # reset the sample data
npm test           # all the tests, in a separate database
npm run test:e2e   # the whole flow in a browser; `npm run test:e2e:ui` to watch it
```

The browser tests need `npx playwright install chromium` once and the app running. They use the
local data: they delete the applicant that they create, and leave one suspended company, "Prueba …".

Data is kept in a Docker volume, so it survives a
restart. The **Restaurar datos de ejemplo** button, which only an admin sees, does the same as
`npm run seed`. Accounts survive a reset.

The API is documented at `/api/docs` (Swagger UI) and `/api/docs-json` (OpenAPI). To try the
rules there, call `POST /api/auth/login` and paste the `accessToken` in **Authorize**. From a
terminal:

```bash
curl -s localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"dental@example.com","password":"<from npm run demo:users>"}'
curl -s localhost:3000/api/auth/me -H 'Authorization: Bearer <accessToken>'
```

<details>
<summary>Develop without rebuilding the image</summary>

```bash
npm install
npm run dev:db     # MySQL on port 3307
npm run dev:api    # API on port 3000
npm run dev:web    # React on port 5173
npm run test:unit
npm run test:integration
npm run lint
```

</details>

## How it works

| Page | Who | What |
| --- | --- | --- |
| `/`, `/empleos` | anyone | search open jobs by text, city, work mode and contract |
| `/registro`, `/ingresar` | anyone | create an applicant account, or log in with any account |
| `/mis-postulaciones`, `/mi-perfil` | applicants | their applications and data |
| `/empresa` | companies | their openings, who applied, and their public details |
| `/admin/empresas`, `/admin/vacantes`, `/admin/aspirantes` | admins | manage the site |
| `/clave` | any account | change the password |

**An application** is `submitted`, then `in_process`, then `hired`. The company can reject it and the
person can withdraw it before the end. Both can apply again after that. The steps live in one place,
[`application-rules.ts`](backend/src/applications/application-rules.ts).

**Two people at once.** A decision is one `UPDATE` whose condition is the rule, so if a company
rejects while the person withdraws, one gets a `409`. A unique index allows one active application
per person and opening. MySQL has no partial indexes, so it uses a generated column that is `NULL`
for rejected and withdrawn ones.

**A new company** gets a temporary password, which the admin sees once. Until the company changes it,
the account can do nothing else. A suspended company cannot log in and its openings leave the board,
but nothing is deleted.

After updating an older copy, press **Restaurar datos de ejemplo** once to load the details of the
sample companies. The accounts of recruiters are deleted by the update.

## Security

The reasons are in [ADR 0005](../docs/adr/0005-autenticacion-jwt.md).

- **Every `/api` route needs a token,** except the login and `GET /api/health`. One global guard
  denies by default, and a test checks every route in the OpenAPI document.
- **A route without `@Roles()` is only for admins,** so a new one is never open by mistake. The
  routes of applicants and companies take their id from the account, never from the request, and
  what belongs to someone else answers `404`. See
  [ADR 0009](../docs/adr/0009-portal-de-empleos-y-aspirantes.md) and
  [ADR 0010](../docs/adr/0010-empresas-y-administracion.md).
- **The token only says which account it is.** It lasts 30 minutes. The role is read from the
  database on each request, so a change applies at once.
  Changing a password ends the other sessions of the account.
- **Failed logins are limited** to 5 per account and 20 per address every 15 minutes, then `429`
  with `Retry-After`. Behind a proxy, set `TRUST_PROXY_HOPS`; without it `X-Forwarded-For` is
  ignored.
- **Logs have no personal data or secrets.**
  [`redact.ts`](backend/src/logging/redact.ts) cleans every level. It works by pattern, so it
  does not recognise a person's name.

## Database

The SQL lives in [`database/`](database), apart from the backend:
[`schema.sql`](database/schema.sql), [`users.sql`](database/users.sql),
[`portal.sql`](database/portal.sql) and [`companies.sql`](database/companies.sql) are migrations that
the backend runs once, in that order, when it starts. [`sample-data.sql`](database/sample-data.sql)
resets the sample data.

```mermaid
erDiagram
  companies ||--o{ openings : "publishes"
  openings ||--o{ applications : "receives"
  candidates ||--o{ applications : "sends"
  companies ||--o| users : "logs in as"
  candidates ||--o| users : "logs in as"

  companies {
    varchar id PK
    varchar name
    varchar nit UK "tax id"
    varchar city
    varchar description
    boolean active "false when suspended"
  }
  openings {
    varchar id PK
    varchar company_id FK
    varchar title
    enum status "open, closed"
    varchar city
    enum work_mode
    enum contract
    int salary_min "NULL if not published"
    int salary_max
    text description
    datetime published_at
  }
  candidates {
    varchar id PK
    varchar name
    varchar role "job they look for"
    varchar city
    text summary
  }
  applications {
    varchar id PK
    varchar candidate_id FK "unique with opening_id and active"
    varchar opening_id FK
    enum status "submitted, in_process, hired, rejected, withdrawn"
    tinyint active "generated: 1, or NULL if rejected or withdrawn"
  }
  users {
    varchar id PK
    varchar email UK
    varchar password_hash "scrypt"
    enum role "admin, company, candidate"
    varchar company_id FK "only for companies"
    varchar candidate_id FK "only for applicants"
    boolean active
    boolean must_change_password
    int token_version "raising it ends the sessions"
  }
```

## Decisions

- **MySQL and NestJS:** the rules need transactions, and Nest gives clear layers.
- **One server** serves the API and the React app: one URL and no CORS.
- **Applying again creates a new application,** so the old one stays as history.
- **Suspend, not delete:** a deleted company would take with it what people applied to.
- **Only an admin can reset the data,** because it deletes everyone's openings and applications.

[`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) has the conventions the code follows.

### With more time

- Email: verify addresses, recover passwords, and tell people when their application moves.
- More than one account per company.
- A history of what admins do on screen. Today it is only in the server's log.

## How I used AI

This describes the first version, a tool for recruiters.

I used Claude Code (Claude Opus) for the plan, the code, the tests and a first draft of this
README. I chose the stack and the visual style, and gave it the conventions of a React project I
work on, which it turned into `docs/CONVENTIONS.md`. I reviewed the plan before any code was written, and
asked for MySQL instead of the PostgreSQL it proposed. That changed the design: MySQL has no
partial indexes, hence the generated column.

It got things wrong. The search box lost letters when typing fast ("sql" became "sl"), because
the router updated the URL in a React transition; the tests did not notice, a run in a real
browser did. It also planned to host the database on a free plan that had just been retired.

A passing test proves little if it can't fail, so the lock was removed on purpose: 29 of the 31
concurrency tests failed. Then it was put back.
