# Project rules

Rules for anyone, person or AI agent, who changes this code. They come from the conventions of
an existing React codebase, extended with NestJS for the backend.

## Principles

1. **Shortest solution that works.** Reuse what exists, then the platform, then an installed
   dependency. No abstractions "for later".
2. **The server owns the rules.** The screen shows what the server decided; it never decides.
3. **One place per rule.** Business rules live only in
   `backend/src/applications/application-rules.ts`.
4. **Every "no" explains itself.** A blocked action carries a reason and what to do about it.

## Structure

```text
database/          plain SQL: schema and sample data
backend/src/
  <domain>/        auth, candidates, openings, applications, recruiters, sample-data
    *.controller   HTTP only: read the request, call the service
    *.service      transactions and orchestration
    *.entity       TypeORM mapping
    *.dto          validated request bodies
  database/        connection options, and migrations that run the SQL files
  logging/         logger that removes personal data and secrets
  scripts/         command line entry points
frontend/src/
  app/             providers, routes, theme
  components/      <domain>/ views and parts; ui/ shared pieces
  hooks/           React Query queries and mutations
  services/        one file per domain; all calls go through services/http.ts
  models/          types returned by the API
  validations/     Zod schemas
```

A domain only has the files it needs.

## Backend (NestJS)

- Controller → service → TypeORM repository. Controllers hold no logic.
- Every request body is a DTO with `class-validator`; unknown properties are rejected.
- Any write to a candidate or their applications runs inside `withLockedCandidate`. Read what
  the decision depends on **after** taking the lock.
- Every route needs a token. `@Public()` opens one and `@Roles()` limits one; the acting recruiter
  comes from `@CurrentUser()`, never from the request.
- Log with Nest's `Logger`, and identify people by id.
- A broken rule is a `409` with `{ code, message, action, applicationIds }`.
- The schema changes only through migrations, whose SQL lives in `database/`. Never edit a
  file that already ran somewhere: add a new one. `synchronize` stays off.

## Frontend (React)

- Flow: component → hook → service → `http.ts`. No `fetch` inside a component.
- Component state uses `State`, `Action`, `reducer`, `defaultState` and `React.useReducer`.
  Do not use `useState`. Action types read `noun.verb`, for example `editor.open`.
- The session lives in `services/session.ts`. A `401` closes it and brings back the login.
- Server data belongs to React Query, never copied into a reducer. Mutations invalidate
  queries on success **and** on error, because an error often means the screen was stale.
- Forms use React Hook Form with a Zod schema from `validations/`.
- State that belongs in the URL, such as the search text, lives in the URL.
- Every view handles loading, empty, error and data.
- Imports use the `@/` alias. Colours come from `app/theme.ts`; components never hardcode them.
- Text contrast is at least 4.5:1, and colour is never the only signal.

## Code style

- Strict TypeScript, no `any`. Code, comments and UI text are in English.
- JSDoc only on the most important functions. It says why, with `@param` and `@returns`, and
  ends with:

```ts
/**
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
```

## Business rules

An application links one candidate to one opening: `draft` → `presented` → `withdrawn`.

1. Candidates can only be added or presented to an **open** opening.
2. One **active** application (draft or presented) per candidate and opening. Withdrawn does
   not count, so the candidate can be added again.
3. A presented candidate is **reserved** for that client: no adding or presenting to another
   client until every presented application with the first one is withdrawn.
4. Drafts reserve nobody.
5. Presenting needs a summary. Adding a draft does not.
6. Withdrawing takes effect immediately.

They must hold when two recruiters act at the same moment.

## Before you commit

`npm run lint`, `npm run build` and `npm test` pass. A changed rule comes with a changed test.
Commits are small, and their message says what changed.
