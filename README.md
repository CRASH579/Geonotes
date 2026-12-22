# GeoNotes

GeoNotes saves a place and a note together. Drop a pin, write down where to meet and choose who can see it. Anyone can open the map and browse public notes without an account.

[Open India Gate on the map](https://web.geonotes.in/?lat=28.61293&lng=77.22949) · [Visit GeoNotes](https://geonotes.in/) · [Run locally](#local-development)

![GeoNotes showing India Gate and nearby pins in New Delhi](react-web/public/geonotes-map.webp)

The screenshots follow a photo walk around India Gate. They use sample notes and profiles in the web app.

<details>
<summary><strong>Find notes nearby</strong></summary>

Choose a radius around the centre of the map or use your location. The list shows the distance, author and audience for each note you can read.

![A photo walk and a stop for chai in the nearby notes list](react-web/public/geonotes-nearby.webp)

</details>

<details>
<summary><strong>Write a note for the group</strong></summary>

Keep a pin private, share it with friends or a group, or publish it. In this example, only members of Delhi walks can read the meeting instructions.

![Writing a note at India Gate for the Delhi walks group](react-web/public/geonotes-compose.webp)

</details>

<details>
<summary><strong>Share the meeting spot</strong></summary>

The browser turns the coordinates into a link and QR code. Anyone with the link can see the spot. Sharing a note keeps its existing audience.

![A location link and QR code for India Gate](react-web/public/geonotes-share.webp)

</details>

**Phone screenshots** · [Map](react-web/public/geonotes-map-phone.webp) · [Nearby](react-web/public/geonotes-nearby-phone.webp) · [Compose](react-web/public/geonotes-compose-phone.webp) · [Share](react-web/public/geonotes-share-phone.webp)

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://www.openmaptiles.org/)

## How it works

React and TypeScript power the web app. MapLibre renders the map, with Leaflet as a fallback. Supabase handles sign-in and enforces the audience of each note. PostGIS finds notes within the selected radius.

| Production | Local path | Source |
| --- | --- | --- |
| [GeoNotes](https://geonotes.in/) | `/` | `react-web/src/site/landing.tsx` |
| [Web app](https://web.geonotes.in/) | `/web/` | `react-web/src/map/entry.tsx` |
| [Utkarsh Jain](https://utkarsh.geonotes.in/) | `/utkarsh/` | `react-web/src/site/portfolio.tsx` |
| [Privacy](https://geonotes.in/privacy/) and [terms](https://geonotes.in/terms/) | `/privacy/` and `/terms/` | `react-web/src/site/legal.tsx` |

The three hosts share one static Vercel Hobby build. `www` redirects to the apex. The app uses its own GeoNotes organization and Mumbai project on Supabase Free. Keep this project separate from Spots. The earlier Flutter app, NestJS API and Docker setup are retained for reference. They are outside this deployment. There is no dependency on `app.geonotes.in` or a native download.

## Local development

Use Node 26 and npm to match the release build. From `react-web` run the following commands.

```sh
npm ci
cp -n .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. All Vite settings are public in a build. Keep database credentials, admin keys, sender keys, OAuth secrets and user exports outside the repository and release directory. Use a local database for experiments. The production URL connects to real data even from localhost.

For a clean local database, run `supabase start` from the repository root with Docker running. The CLI applies the migrations in `supabase/migrations`. Use its local API URL and publishable key. Local email goes to the test mail viewer in the CLI output. Start the web server with `npm run dev -- --host 127.0.0.1` from `react-web` and open [the map](http://127.0.0.1:5180/web/).

The public pages render at build time. A broken link returns HTTP 404 with a static page linking to the map, portfolio, résumé and homepage. The Three.js scenes load separately, with static artwork for reduced graphics support. The map uses MapLibre with OpenFreeMap tiles and a Leaflet fallback. Only submitted place names go to Photon. Paste coordinates or a GeoNotes location link to resolve a pin locally. The last five selections stay in memory until you clear them or reload. GPS remains optional.

With location permission the blue dot follows the device while the map tab is visible. A new visit centres on the first reading. A shared pin, sign-in handoff or map interaction takes priority. Use **Locate me** to return after a pan. The map sends its centre and radius to Supabase for nearby pins, including when it first centres on your location. Subsequent GPS updates only move the local dot and refresh the location card. A draft, link or QR code keeps the coordinates you chose. Browser location access can be turned off in site settings.

**Share location** creates a link and QR code on your device. Both include coordinates. The optional label goes in the URL fragment. People with the link can read it. The résumé source is `react-web/resume/Utkarsh-Jain.tex`. Rebuild the public PDF with `tectonic --outdir public resume/Utkarsh-Jain.tex` from `react-web`.

## The portfolio

The [GeoNotes gallery](https://utkarsh.geonotes.in/#geonotes) shares the screenshots above. When refreshing them, use sample accounts and public landmarks. The desktop captures are 2160 × 1230 and the phone captures are 904 × 1504.

[Utkarsh’s portfolio](https://utkarsh.geonotes.in/) uses the Catppuccin Mocha palette, GeoNotes green and the compact typography of JStudio. The header plays the same loop you can edit under After hours. The first work sample runs two rules from the [Minesweeper solver](https://github.com/CRASH579/minesweeper-basic-AI) on a small board. The second lets you compare the two request patterns behind a stalled assessment. After hours you can edit a beat, scrub through cuts and switch window layouts on the monitor. The [Linux configuration](https://github.com/CRASH579/crazyos) is public.

Last Metro stores the route in this browser. Rotate tracks with a tap or use the arrow keys and Enter. Visit the numbers in order and run the train. Bridges carry straight on. Paired bends turn in opposite directions. The last ticket is a game reward. It can be recovered from the client code, so keep secrets out of it. The tests solve the boards independently of the train animation, validate the stop order and check the ticket after a reload.

The visual references were [Hallmark](https://github.com/Nutlope/hallmark) for giving the page one recognizable scene, [Impeccable](https://github.com/pbakaus/impeccable) for checking typography and contrast, [Bartosz Ciechanowski](https://ciechanow.ski/) for explaining engineering through controls and [Emil Kowalski](https://emilkowal.ski/ui/good-vs-great-animations) for motion that responds to input. The GeoNotes landing page renders its city in 3D. The portfolio synthesizes its instrument sounds in the browser. The [JStudio gallery](https://utkarsh.geonotes.in/#jstudio) uses three full-size screenshots of Night Bus from the HTML prototype. Copy them from the JStudio repository’s `screenshots/` folder to `public/` with the `jstudio-` prefix when updating the gallery. With the development server running, use `node scripts/art.mjs --portfolio` from `react-web` to refresh the portfolio preview.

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

The Vercel production branch is `main` in [CRASH579/Geonotes](https://github.com/CRASH579/Geonotes). The two checks below run independently.

* GitHub Actions runs `.github/workflows/web.yml` on pull requests to main and pushes to main. It installs the locked dependencies, tests the archive importer on synthetic input, builds all three sites and opens them in Chrome on desktop and phone viewports. It needs read access to the repository and the two public Vite values as Actions variables.
* The Vercel GitHub installation is scoped to this repository. Project `geonotes-in` uses the `react-web` root, Node 26, Other, `npm ci --include=dev` and `npm run build:vercel`. Keep both public Vite values on Preview and Production. Pushes to main deploy all three hosts. Other branches get previews. The Vercel build runs the web unit tests, TypeScript checks, static rendering and packaging before publishing. It does not wait for the separate Chrome job.

Check the source commit on the [GitHub run](https://github.com/CRASH579/Geonotes/actions) and the Vercel production deployment after the first push. Open all three domains, the résumé and a shared pin. Use Vercel’s previous ready production deployment to roll back if needed. Database migrations and email templates stay separate.

From `react-web` use these commands with Chrome installed. Local tests use the preview build on port 4180.

```sh
npm test
npm run build:vercel
npm run e2e
GEONOTES_TEST_ORIGIN=https://geonotes.in npm run e2e
```

Use a disposable database for permission checks. From the repository root run the following command using a private database connection. The test creates four identities, exercises the real roles and always rolls back.

```sh
( echo 'begin;'; cat supabase/tests/access.sql; echo 'rollback;' ) | psql -X -v ON_ERROR_STOP=1 "$TEST_DATABASE_URL"
```

Review `supabase db push --remote="$PROJECT_REF" --dry-run --skip-vault` before applying schema changes. Keep all DDL in dated migrations. For a manual release, package only the validated public build. Link an empty directory to the personal Vercel project `geonotes-in` and run from `react-web` with the production public environment.

```sh
npm run build:vercel
npm run package:vercel -- "$RELEASE_DIR"
(cd "$RELEASE_DIR" && vercel deploy --prebuilt --prod)
GEONOTES_TEST_ORIGIN=https://geonotes.in npm run e2e
```

The packaging script validates the project, scans for private credentials and sets the host routes and security headers. Check HTTPS on all three hosts, the `www` redirect and the résumé after each release. Only the built files are served. Both original GitHub Pages sites redirect to the new domains. This repository publishes `docs/index.html` and `docs/404.html` from main. Keep those two entries in sync with [geonotes-gh](https://github.com/CRASH579/geonotes-gh) when routes change. The pages use a fixed list of destinations and drop query parameters.
