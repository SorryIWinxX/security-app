# Project rules

Rules for anyone, person or AI agent, who changes this code. They come from the conventions of
an existing React codebase, extended with NestJS for the backend.

## Principles

1. **Shortest solution that works.** Reuse what exists, then the platform, then an installed
   dependency. No abstractions "for later".
2. **The server owns the rules.** The screen shows what the server decided; it never decides.
3. **One place per rule.** Business rules live only in
   `backend/src/applications/application-rules.ts`.
4. **Every "no" explains itself.** A blocked action carries a reason in Spanish, ready to show.

## Structure

```text
database/          plain SQL: schema and sample data
backend/src/
  <domain>/        auth, admin, company-area, me, jobs, applications, sample-data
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
- A change of status is one conditional `UPDATE`: the rule goes in its `WHERE`. A write that reads
  first, such as applying, runs inside `withLockedCandidate` and reads **after** taking the lock.
- Every route needs a token. `@Public()` opens one, and without `@Roles()` it is only for admins.
  The acting company or candidate comes from `@CurrentCompanyId()` or `@CurrentCandidateId()`,
  never from the request, and goes in the query: what is not theirs is a `404`.
- Log with Nest's `Logger`, and identify people by id.
- A broken rule is a `409` with a `message`.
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

- Strict TypeScript, no `any`. Code and comments are in English; everything a person reads on
  the screen is in Spanish.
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

An application links one person to one opening: `submitted` → `in_process` → `hired`.

1. People can only apply to an **open** opening of an **active** company.
2. One **active** application per person and opening. Rejected and withdrawn do not count.
3. The company can reject, and the person withdraw, until it is hired, rejected or withdrawn.
4. A company sees only who applied to it, and stops seeing who withdraws.
5. Closing an opening does not stop the applications that it already has.

They must hold when two people act at the same moment.

## Before you commit

`npm run lint`, `npm run build` and `npm test` pass. A changed rule comes with a changed test.
Commits are small, and their message says what changed.
