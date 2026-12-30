# Candidate openings

A public job board, in Spanish, where people look for a job, apply and follow each application;
and a panel, also in Spanish, where a recruiter accepts them, presents them to a client, and always sees why a
candidate can't be added.

React + MUI, NestJS + TypeORM, MySQL.

## Run it

You need Docker and Node.js. The first run creates `.env` with random secrets, and later
runs add the ones an older `.env` lacks.

```bash
npm start            # http://localhost:3000, with the sample data loaded
npm run demo:users   # in another terminal: the emails and passwords to log in
```

| Account            | Role        | Can                                        |
| ------------------ | ----------- | ------------------------------------------ |
| `dana@example.com` | `admin`     | everything, and reset the sample data      |
| `omar@example.com` | `recruiter` | search, edit, accept, present and withdraw |
| `lucia@example.com` | `candidate` | apply, follow and withdraw their own, edit their profile |

The passwords exist only in your `.env`. After changing one there, start again to apply it.

With the app running, in another terminal:

```bash
npm run seed       # reset the sample data
npm test           # all the tests, in a separate database
npm run test:e2e   # the whole flow in a browser; `npm run test:e2e:ui` to watch it
npm run case8      # case 8: two recruiters present Peter Vale at the same time
```

The browser tests need `npx playwright install chromium` once and the app running. They use the
local data and delete the account that they create.

`npm run case8` resets the sample data first. Data is kept in a Docker volume, so it survives a
restart. The **Restaurar datos de ejemplo** button, which only an admin sees, does the same as
`npm run seed`. Accounts survive a reset.

The API is documented at `/api/docs` (Swagger UI) and `/api/docs-json` (OpenAPI). To try the
rules there, call `POST /api/auth/login` and paste the `accessToken` in **Authorize**. From a
terminal:

```bash
curl -s localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"omar@example.com","password":"<from npm run demo:users>"}'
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

**Two clicks.** Open a candidate, press **Add** next to the opening. There is no confirmation
step, because a draft reserves nobody and can be withdrawn.

**One source for every answer.**
[`application-rules.ts`](backend/src/applications/application-rules.ts) has plain functions that
return `null` or a block: a code, a reason, what to do, and the applications to look at. The
profile request runs them for every opening and draft, so the screen explains itself before
anyone tries. A write runs the same functions again before saving.

**Two recruiters at once.** Every write about a candidate first locks that candidate's row
(`SELECT … FOR UPDATE`) and only then reads and decides, in
[`candidate-lock.ts`](backend/src/candidates/candidate-lock.ts). The second recruiter waits,
sees the first one's change and gets a `409` with the reason. Different candidates never wait
for each other. Without the lock, the concurrency tests fail.

**A second guard in the database.** A unique index allows one active application per candidate
and opening. MySQL has no partial indexes, so it uses a generated column that is `NULL` for
withdrawn applications.

## The job board

| Page | Who | What |
| --- | --- | --- |
| `/` and `/empleos` | anyone | search open jobs by text, city, work mode and contract |
| `/registro`, `/ingresar` | anyone | create an applicant account, or log in with any account |
| `/mis-postulaciones`, `/mi-perfil` | applicants | their applications and data |
| `/panel` | staff | the recruiters' panel |

An application starts as `submitted`. A recruiter accepts it, and it becomes a draft that follows
the rules above, or rejects it. Like a draft, it reserves nobody.

After updating an older copy, press **Restaurar datos de ejemplo** once to load the jobs of the board.

## Security

The reasons are in [ADR 0005](../docs/adr/0005-autenticacion-jwt.md).

- **Every `/api` route needs a token,** except the login and `GET /api/health`. One global guard
  denies by default, and a test checks every route in the OpenAPI document.
- **A route without `@Roles()` is only for staff,** so a new one is never open to applicants by
  mistake. Applicant routes take the candidate from the account, never from the request. See
  [ADR 0009](../docs/adr/0009-portal-de-empleos-y-aspirantes.md).
- **The token only says which account it is.** It lasts 30 minutes. The role is read from the
  database on each request, so a change applies at once.
- **Failed logins are limited** to 5 per account and 20 per address every 15 minutes, then `429`
  with `Retry-After`. Behind a proxy, set `TRUST_PROXY_HOPS`; without it `X-Forwarded-For` is
  ignored.
- **Logs have no personal data or secrets.**
  [`redact.ts`](backend/src/logging/redact.ts) cleans every level. It works by pattern, so it
  does not recognise a person's name.

## Database

The SQL lives in [`database/`](database), apart from the backend:
[`schema.sql`](database/schema.sql) creates the tables and
[`users.sql`](database/users.sql) adds the accounts, and
[`sample-data.sql`](database/sample-data.sql) resets the sample data. The backend runs the first
two once, as migrations, when it starts.

```mermaid
erDiagram
  clients ||--o{ openings : "has"
  openings ||--o{ applications : "receives"
  candidates ||--o{ applications : "has"
  recruiters |o--o{ applications : "last changed"
  recruiters ||--o| users : "logs in as"

  clients {
    varchar id PK
    varchar name
  }
  openings {
    varchar id PK
    varchar client_id FK
    varchar title
    enum status "open, closed"
  }
  candidates {
    varchar id PK
    varchar name
    varchar role
    text summary "empty until written"
  }
  applications {
    varchar id PK
    varchar candidate_id FK "unique with opening_id and active"
    varchar opening_id FK
    enum status "draft, presented, withdrawn"
    tinyint active "generated: 1, or NULL if withdrawn"
    varchar updated_by FK "NULL for sample data"
    datetime created_at
    datetime updated_at
  }
  recruiters {
    varchar id PK
    varchar name
  }
  users {
    varchar id PK
    varchar email UK
    varchar password_hash "scrypt"
    enum role "recruiter, admin"
    varchar recruiter_id FK "unique"
  }
```

A reservation is not stored. It follows from the presented applications, so withdrawing the last
one frees the candidate at once.

## Decisions

- **Lock instead of a version check or `SERIALIZABLE`:** a reservation depends on several rows,
  and a lock on the one row they share is easy to explain and needs no retries.
- **MySQL and NestJS:** the rules need transactions and row locks, and Nest gives clear layers.
- **One server** serves the API and the React app: one URL and no CORS.
- **One endpoint reads candidates:** `GET /api/candidates?search=` finds people and
  `GET /api/candidates?id=k2` returns one profile, or `404`.
- **Adding again creates a new application,** so the withdrawn one stays as history.
- **Several reasons at once:** the screen shows one, in this order: closed opening, existing
  application, reservation, missing summary.
- **A saved summary can be edited but not emptied,** so a presented candidate always has one.
- **Only an admin can reset the data,** because it deletes everyone's work.
- **The recruiter comes from the token** and is recorded on each change.

[`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) has the conventions the code follows.

### With more time

- Close and reopen openings. That write must also lock the opening, because today nothing in
  the app changes its status.
- Update the screen live when another recruiter acts. Today it refreshes on focus and after
  each action.
- Browser tests in the repository. I checked the eight cases in a real browser, but only the
  rules and the API have automated tests.
- A full history of who changed what, pagination, and a search box for openings.

## How I used AI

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

## Another way

I would start from the opening, not the candidate. When a client opens a job, the app suggests a
short list of people who fit and are free, each with the sentence from their summary that
explains why. The recruiter answers "add" or "not this one" with one key.

Blocked people would not appear as errors. They would wait in a "free soon" group, and the app
would tell the recruiter when they are released.

The recruiter stops searching and only decides. The risk is trust: a poor suggestion hides good
people, so search must stay. I would first test it with a hand-made list for one real opening.
