# Hosting MatriNova

```text
Browser ──► Railway (one container, port 7860)
              Nginx ├── website
                    ├── /api/anemia/*  ──► anemia service       (port 8000)
                    └── /api/*         ──► pulse, breathing, accounts, records (port 8001)
                                              └──► Supabase PostgreSQL (DATABASE_URL)

Browser ──► Vercel (website only) ──► forwards /api/* to Railway (vercel.json)
```

The Railway address runs the whole app by itself. Vercel is an optional second address for the same app and data.

## 1. Railway

1. The service must deploy the branch `main` of `blueblood897/MatriNova`. If it deploys a fork, sync the fork first (GitHub: **Sync fork → Update branch**).
2. In **Variables**, set:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The Supabase **Session pooler** address. Leave it as it is if it is already set. |
| `MATRINOVA_ADMIN_PASSWORD` | 10 characters or more. Creates the first admin (`admin`). |
| `MATRINOVA_DEMO_PASSWORD` | Optional, 8 characters or more. Adds sample families and staff. Leave out for real use. |

3. Deploy. The public address must point to port **7860**.

The passwords are read only while the database has no accounts. Changing them later does not change existing accounts. `MATRINOVA_SUPERVISOR_PIN` is no longer used.

## 2. Supabase

Nothing to do by hand. On the first start the server adds the new tables and columns and turns on row-level security. Existing records are kept. Families saved by the earlier version have no health worker yet: the admin assigns them on the **Families** page.

Never commit or share `DATABASE_URL`.

## 3. Vercel (optional)

Deploy the same branch with the `Vite` preset. `VITE_API_BASE_URL` is no longer used. If the Railway address changes, update it in `vercel.json`, and in `ENGINE_ORIGINS` in `deploy/start.sh` if the Vercel address changes.

## 4. Check

- `https://<railway address>/api/ready` shows `"ready": true`, with `database` and `anemia` true.
- Sign in as `admin`. **System** shows PostgreSQL and both scan services working.

Every push that touches the server or website is built and tested as a container by GitHub Actions (`.github/workflows/container.yml`), including an upgrade of an old database.
