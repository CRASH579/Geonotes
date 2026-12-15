# GeoNotes

GeoNotes saves a place and a note together. Open the map without an account to browse nearby public pins. Sign in to keep your own library, share with a friend or invite a group.

| Production | Local path | Source |
| --- | --- | --- |
| [GeoNotes](https://geonotes.in/) | `/` | `react-web/src/site/landing.tsx` |
| [Web app](https://web.geonotes.in/) | `/web/` | `react-web/src/map/entry.tsx` |
| [Utkarsh Jain](https://utkarsh.geonotes.in/) | `/utkarsh/` | `react-web/src/site/portfolio.tsx` |
| [Privacy](https://geonotes.in/privacy/) and [terms](https://geonotes.in/terms/) | `/privacy/` and `/terms/` | `react-web/src/site/legal.tsx` |

The three hosts share one static Vercel Hobby build. `www` redirects to the apex. The app uses its own GeoNotes organization and Mumbai project on Supabase Free. Keep this project separate from Spots. The earlier Flutter app, NestJS API and Docker setup are retained for reference. They are outside this deployment. There is no dependency on `app.geonotes.in` or a native download.

## Local development

Use Node 22.18+ or 24 LTS and npm. From `react-web` run the following commands.

```sh
npm ci
cp -n .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. All Vite settings are public in a build. Keep database credentials, admin keys, sender keys, OAuth secrets and user exports outside the repository and release directory. Use a local database for experiments. The production URL connects to real data even from localhost.

For a clean local database, run `supabase start` from the repository root with Docker running. The CLI applies the migrations in `supabase/migrations`. Use its local API URL and publishable key. Local email goes to the test mail viewer in the CLI output. Start the web server with `npm run dev -- --host 127.0.0.1` from `react-web` and open [the map](http://127.0.0.1:5180/web/).

The public pages render at build time. The Three.js scenes load separately, with static artwork for reduced graphics support. The map uses MapLibre with OpenFreeMap tiles and a Leaflet fallback. Place search uses Photon. Latitude and longitude work directly. GPS is optional. The résumé source is `react-web/resume/Utkarsh-Jain.tex`. Rebuild the public PDF with `tectonic --outdir public resume/Utkarsh-Jain.tex` from `react-web`.

## Accounts and permissions

Set the Supabase Auth site URL and Google origin to `https://web.geonotes.in`. Allow `https://web.geonotes.in/` as the return URL. Add only the development and preview addresses you use. The Google client redirects to the project's Supabase Auth callback. Use Google or email with confirmation enabled. Custom SMTP uses `smtp.resend.com` on port 465, username `resend` and a sending-only key restricted to `mail.geonotes.in`. Never put this key in Vite. Enter the eight-digit code on the device that requested it. A link also works in the same browser with the original PKCE verifier. The email templates in `supabase/templates` are shared by signup and recovery in local development and can be applied separately in Authentication → Emails → Templates. Avoid uploading the local server configuration over the live providers.

Select the **geo** schema in Supabase Table Editor. The application exposes selected functions in `public`. Keep the tables under `geo` outside the exposed schemas. PostGIS handles radius and distance. Row policies and checked functions decide who may read or change a pin. A link identifies a pin and grants no access. Friends require a mutual connection. Group pins require membership. Trash is visible to the author. Restoring a note from Trash makes it private.

Admin access requires a confirmed Supabase email matching the SHA-256 digest in `geo.admin_emails`. The owner can open **My account → Admin controls** for reports, people, public pins and the archive. A user cannot grant access through profile fields. Keep the digest allowlist under database administrator control.

## Earlier GeoNotes data

The original Flutter app wrote `notes` without owner IDs. The later Firebase site wrote `test-notes` and `users`. The importer retains source IDs, timestamps, field variants, precise coordinates, original visibility, connection records and any image reference. It stores email digests. Passwords, sessions and remote files stay outside the import. Firebase Storage required billing to download the one referenced PNG, so only the original reference was retained.

The first import contained 228 ownerless notes, 26 attributed notes, 8 profile documents for 7 identities and 20 connection entries. The ownerless notes stay read-only under **Admin controls → Archive**. An attributed note becomes a private live pin only when its verified owner chooses **My account → Restore library**. Previous mutual connections appear as suggestions once both people restore. The original records remain in the restricted archive.

Keep each source collection as a complete Firestore REST document array in a separate protected file named `notes.json`, `test-notes.json` or `users.json`. Use an owner-only directory outside this repository. Set `FIREBASE_PROJECT_ID` to the original project ID from the personal Firebase console. The importer checks every source path against it. Verify identity pairs against Firebase Authentication separately. `VERIFIED_PAIRS` is a comma-separated list of lower-case SHA-256 hex digests, each computed as `sha256(uid + "|" + sha256(trim(email).toLowerCase()))` using UTF-8 and lowercase hex for the inner hash. Never infer a match from a display name. The owner email supplied through `GEO_OWNER` seeds the admin allowlist. Every restored identity, including the owner, must match an independent Firebase Authentication record and a confirmed Supabase email. Nine Firebase logins had no profile or pins. Each person can use Google or register again with the original address. Run from the repository root after checking the project reference and setting the environment variables.

```sh
umask 077
node supabase/scripts/restore-firestore.mjs "$PRIVATE_EXPORT_DIR" "$NEW_PRIVATE_SQL_FILE"
supabase db query --remote="$PROJECT_REF" --file "$NEW_PRIVATE_SQL_FILE" --yes
```

The output file must be new. It contains sensitive data. The transaction compares the imported fields before committing, skips duplicates and rolls back on conflicts. Reconcile the counts in `geo.early_notes`, `geo.early_profiles`, `geo.early_identities` and `geo.early_connections`. Check `live_id` for restored pins. Changing the new project never updates security rules on the old Firestore. Check for late changes on the old source before retiring it.

## Private backup

The local studio keeps timestamped PostgreSQL 17 dumps in `.tools/snapshots` outside both repositories. From the studio directory, set `file` to the relative dump path, then run `shasum -a 256 --check "$file.sha256"` and `pg_restore --list "$file"`. Keep these files private. The dumps include the 15 `geo` tables and the application's public functions. They exclude Supabase Auth, passwords, sessions and external image files.

Rehearse recovery in an isolated database with the same extensions and roles. Reconcile the owner UUIDs with verified Auth identities before restoring any rows that reference them. Check the archive, live counts and access tests before routing traffic to a restored database. Never restore over the running project.

## Checks and release

From `react-web` use these commands with Chrome installed. Local tests use the preview build on port 4180.

```sh
npm test
npm run build
npm run e2e
GEONOTES_TEST_ORIGIN=https://geonotes.in npm run e2e
```

Use a disposable database for permission checks. From the repository root run the following command using a private database connection. The test creates four identities, exercises the real roles and always rolls back.

```sh
( echo 'begin;'; cat supabase/tests/access.sql; echo 'rollback;' ) | psql -X -v ON_ERROR_STOP=1 "$TEST_DATABASE_URL"
```

Review `supabase db push --remote="$PROJECT_REF" --dry-run --skip-vault` before applying schema changes. Keep all DDL in dated migrations. An app release packages only the validated public build. Link an empty directory to the personal Vercel project `geonotes-in` and run from `react-web` with the production public environment.

```sh
npm run build
npm run package:vercel -- "$RELEASE_DIR"
(cd "$RELEASE_DIR" && vercel deploy --prebuilt --prod)
GEONOTES_TEST_ORIGIN=https://geonotes.in npm run e2e
```

The packaging script validates the project, scans for private credentials and sets the host routes and security headers. Check HTTPS on all three hosts, the `www` redirect and the résumé after each release. Only the built files go to Vercel. Both original GitHub Pages sites redirect to the new domains. This repository publishes `docs/index.html` and `docs/404.html` from main. Keep those two entries in sync with [geonotes-gh](https://github.com/CRASH579/geonotes-gh) when routes change. The pages use a fixed list of destinations and drop query parameters.
