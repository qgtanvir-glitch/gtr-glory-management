# GTR GLORY MANAGEMENT

A mobile-responsive Guild management and credit portal backed by PostgreSQL.

## Core features

- User registration and login with scrypt password hashes.
- User dashboard, credit balance, immutable transaction history and launch history.
- Credit adjustments and user suspension controls for administrators.
- Guild profiles and Glory records marked as **admin verified**.
- Announcements and threaded support tickets.
- Admin overview, user management, service management, audit log and support moderation.
- Account password change.
- API rate limits for login, registration and launch requests.
- GitHub Actions syntax validation for backend and inline frontend JavaScript.

## Runtime requirements

- Node.js 20+
- PostgreSQL
- Render web service (or another Node.js host)

## Environment variables

Configure secrets in the hosting provider's environment settings. Never commit secret values to Git.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Long, random signing secret for sessions |
| `ADMIN_USERNAME` | Yes | Admin login username |
| `ADMIN_PASSWORD` | Yes | Admin login password |
| `STARTING_CREDITS` | No | Initial user credits (default 100) |
| `CREDIT_PER_BOT` | No | Credits charged per bot (default 10) |
| `GUILD_API_BASE` | For live launch | Official provider API base URL |
| `GUILD_API_KEY` | For live launch | Official provider credential |
| `GUILD_API_LAUNCH_PATH` | No | Provider launch path (default `/launch`) |

Do not set the Guild API variables until the provider's official documentation confirms the endpoint, authentication method and request/response schema. A Render API key is not a Guild Glory API credential.

## Local development

```bash
npm install
npm run check
npm start
```

Set the environment variables before starting the server. The application listens on the port supplied by the host (or port 10000 locally).

## Database behavior

The server initializes tables and additive columns on startup. It does not drop tables or clear existing records. Back up production data before any future schema or deployment operation.

## Production safety

- Do not represent manually verified Glory data as a live provider feed.
- Launch requests remain unavailable until a legitimate provider API is configured.
- Never put API credentials in browser JavaScript, HTML, Git commits, screenshots or chat messages.
- Test changes on a separate staging database before merging into the production branch.
- Keep a verified backup and rollback plan before production deployment.
