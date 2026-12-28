# Candidate openings

A recruiter adds a candidate to a job opening from the candidate's profile, and always sees why
a candidate can't be added.

React + MUI, NestJS + TypeORM, MySQL.

**Live app:** https://preview-yyqw--candidate-openings.amplify.app (no account needed; "Reset sample data" restores the starting data)

## Run it

You need Docker, and Node.js only for its `npm` command. There is nothing to install.

```bash
npm start          # http://localhost:3000, with the sample data loaded
```

With the app running, in another terminal:

```bash
npm run seed       # reset the sample data
npm test           # all the tests, in a separate database
npm run case8      # case 8: two recruiters present Peter Vale at the same time
```

`npm run case8` resets the sample data first. Data is kept in a Docker volume, so it survives a
restart. The **Reset sample data** button does the same as `npm run seed`.

The API is documented at `/api/docs` (Swagger UI) and `/api/docs-json` (OpenAPI). The rules can
be tried there without the screen.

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

## Database

The SQL lives in [`database/`](database), apart from the backend:
[`schema.sql`](database/schema.sql) creates the tables and
[`sample-data.sql`](database/sample-data.sql) resets the sample data. The backend runs the first
one once, as a migration, when it starts.

The live app runs on AWS Amplify ([`amplify.jsonc`](amplify.jsonc)): React as static files and
`/api` on NestJS. Its database is TiDB Cloud, which speaks the MySQL protocol.

```mermaid
erDiagram
  clients ||--o{ openings : "has"
  openings ||--o{ applications : "receives"
  candidates ||--o{ applications : "has"
  recruiters |o--o{ applications : "last changed"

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
- **Anyone can reset the data.** That is only right for a demo.
- **No login:** the chosen recruiter goes in a header and is recorded on each change.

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
