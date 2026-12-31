# Neon setup

Accounts are optional. The browser talks to two Neon services directly, with no server of our own:

- **Neon Auth** (Managed Better Auth) handles sign-up, email codes, Google sign-in and sessions.
- **Data API** (PostgREST) reads and writes `public.records` with the user's token. Row-Level Security limits every request to the caller's own rows.

## Branches

| Neon branch | Used by                                 | Localhost sign-in |
| ----------- | --------------------------------------- | ----------------- |
| `main`      | The deployed site                       | Off               |
| `dev`       | Local development, through `.env.local` | On                |

Each branch has its own URLs, users and data.

## Local setup

```bash
cp .env.example .env.local
neon neon-auth status --project-id <id> --branch dev   # base_url -> VITE_NEON_AUTH_URL
neon data-api get --project-id <id> --branch dev --database neondb   # url -> VITE_NEON_DATA_API_URL
```

For the deployed site, set the same two variables to the `main` URLs in the host's settings and redeploy.

## Migrations

Plain SQL files in `db/migrations/`, applied in order. Try each one on `dev` first.

```bash
DB=$(neon connection-string dev --project-id <id>)
psql "$DB" -v ON_ERROR_STOP=1 -f db/migrations/0001_records.sql
psql "$DB" -f db/tests/rls.sql
neon data-api refresh-schema --project-id <id> --branch dev --database neondb
```

`db/tests/rls.sql` acts as two users and checks that neither can touch the other's rows. It rolls back everything. Run it after any change to a table or policy.

A new table is not reachable from the Data API until a migration grants access. When granting, enable RLS and add policies in the same migration.

## A new Neon project

```bash
neon neon-auth enable --project-id <id>
neon neon-auth config email-password update --project-id <id> \
  --require-email-verification --send-verification-email-on-sign-up \
  --send-verification-email-on-sign-in --email-verification-method otp \
  --revoke-sessions-on-password-reset
neon data-api create --project-id <id> --branch main --database neondb \
  --auth-provider neon_auth --no-add-default-grants
neon neon-auth domain add https://your-site.example --project-id <id> --branch main
```

## Before real users sign up

- **Google:** `main` uses Neon's shared Google keys, which are for development only and show Neon's name. Create a Google OAuth client with the redirect URI `<VITE_NEON_AUTH_URL>/callback/google`, then run `neon neon-auth oauth-provider update --provider-id google --oauth-client-id … --oauth-client-secret-file …`.
- **Email:** codes are sent from Neon's shared address with low limits. Configure SMTP with `neon neon-auth config email-provider update`.
