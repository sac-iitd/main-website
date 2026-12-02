# Day Scholars portal — Nexus integration

The SAC frontend now shows only the signed-in student's hostel record. Authentication stays with the already approved Nexus OAuth client and callback:

- Registered Server URI: `https://sac.iitd.ac.in`
- Registered Redirect URI: `https://sac.iitd.ac.in/nexus/api/auth/iitd/callback`
- Start: `GET /nexus/api/auth/iitd/start?purpose=day-scholars`
- Personal record: `GET /nexus/api/day-scholars/me`
- Sign out: `POST /nexus/api/day-scholars/logout`
- Final landing page: `https://sac.iitd.ac.in/day-scholars`

No new client ID, secret, OAuth callback, database table, or npm dependency is required. Use the existing Nexus secrets on its server. Never add them to the frontend or this repository.

## Prepared code

`nexus-day-scholars.patch` contains the backend extension and its tests. It was prepared against local Nexus commit `94e1c6f53802d3321a2b197654bbcb92b24e65b1` on `deploy/sqlite`. That local branch was two commits ahead of its remote tracking ref. The original `/Users/mymac/POR-ECA-Portal` checkout was left untouched. The ready-to-test isolated copy is at `work/nexus` (ignored by the main site repository).

Inspect the deployed Nexus revision during deployment. Run `git apply --check` before applying the patch; reconcile changes if its callback has diverged. Do not replace the live Nexus checkout with the isolated local copy or push the original local branch blindly: it has unrelated work and tracked database artifacts.

From an appropriate Nexus checkout, apply the extension:

```sh
git apply --check /path/to/main-website/integration/nexus-day-scholars.patch
git apply /path/to/main-website/integration/nexus-day-scholars.patch
```

## Private data

All **5,127 original records across 17 hostels** were preserved byte-for-byte at `private-data/day-scholars.json`, with an extraction checksum in `day-scholars-data-manifest.json`. The isolated Nexus copy also has a local private copy at `work/nexus/backend/private/day-scholars.json`.

Both locations are ignored by Git and restricted locally to their owner. These records must be transferred directly to a private directory on the server, **outside `/var/www/sac/https/html`**, and readable only by the Nexus service account. Set this in Nexus's server environment:

```dotenv
DAYSCHOLARS_DATA_FILE=/absolute/private/path/day-scholars.json
DAYSCHOLARS_SITE_URL=https://sac.iitd.ac.in
NODE_ENV=production
```

If `DAYSCHOLARS_DATA_FILE` is omitted, the backend defaults to `backend/private/day-scholars.json` relative to its installed code. Prefer an explicit path outside all web roots in production. `DAYSCHOLARS_SITE_URL` defaults to the SAC HTTPS origin. Existing Nexus OAuth/JWT configuration is reused; do not overwrite it.

The loader validates row shape, entry year, and duplicate IDs. Replace the private file atomically and restart Nexus to load future updates. Run the record parser before replacing the production file. A missing or malformed file returns a generic 503; it never falls back to public records.

The former list was public. Removing it from current source and assets cannot retract historical Git commits, downloaded copies, or browser caches. This work does not rewrite Git history.

## Identity and sessions

Only identity fields obtained by the Nexus server from IITD are used. A valid full entry number from `uniqueiitdid` or the documented-in-code Kerberos format resolves the student's entry number. Conflicting identities fail closed; names and client-supplied IDs are never used to select records. All 5,127 allocation entry numbers passed the Kerberos conversion round-trip check.

Day Scholars uses its own opaque, HttpOnly, SameSite=Lax session cookie (Secure in production), scoped to `/nexus/api/day-scholars`, with a four-hour absolute lifetime. Logout invalidates that session server-side and leaves Nexus's authority/complaint sessions alone. Login state is signed using Nexus's existing state helper and also bound to a random cookie in the initiating browser; it expires in ten minutes and is consumed once. Redirects for this flow always go to the configured `/day-scholars` page, never a user-supplied return URL.

The current store is in memory and is intended for **one Nexus process**. Restarting the process safely signs these users out. Before deploying, inspect the process manager: use one fork-mode process for this implementation. Multiple workers, cluster mode, or multiple replicas require a shared session/pending-flow store first. No change to the institutional OAuth registration is needed for such a store change.

## Local checks

Root frontend dependencies are installed. The local isolated backend currently reuses the original checkout's installed `node_modules` via a symlink; this symlink is not part of the patch. A fresh Nexus checkout should install its own dependencies using its lockfile.

```sh
npm run build
npm run verify:day-scholars
npm run test:day-scholars
```

The last command expects the prepared `work/nexus/backend` checkout. To run the tests directly in another patched Nexus checkout:

```sh
cd backend
node --test src/day-scholars/portal.test.cjs
node node_modules/jest/bin/jest.js src/day-scholars/callback.spec.js --runInBand
```

Tests use synthetic identities and no real OAuth credentials. They cover record isolation, forged/expired sessions, browser-bound single-use login state, cancellation, logout CSRF/revocation, private-file errors, fixed return URLs, and regression checks for the original authority and complaint login branches.

Vite forwards `/nexus/api` to local port 5051, removing `/nexus` before forwarding to Express. Real IITD login cannot complete entirely on localhost with the existing production callback. Browser QA used an ignored, loopback-only synthetic provider in `work/qa-server.cjs`; it is not included in the production build or Nexus patch.

Support links use the SAC Deputy General Secretary address already published in the main site footer: `dgssac@admin.iitd.ac.in`.

## Deployment order

1. Enable the VPN, inspect the deployed Nexus code, process manager, API proxy, static roots, and service-account permissions. Preserve existing secrets, databases, uploads, and unrelated work.
2. Back up the current static build/root index and Nexus code/config. Keep backups outside publicly served directories. Store a private backup of the original allocation list as well.
3. Apply the Nexus extension, install the private data file, and set the environment above. Check the data checksum. Confirm one process or implement a shared session store before proceeding.
4. Restart only Nexus with the updated environment. The current proxy should already forward `/nexus/api/*` to the backend's `/api/*`; verify the new `/day-scholars` endpoints pass through it. Verify an unauthenticated `GET /nexus/api/day-scholars/me` returns 401 JSON with `Cache-Control: no-store`, not HTML.
5. Deploy the rebuilt main-site `dist` and root `index.html` together. Live inspection confirmed Apache serves `/var/www/sac/https/html/dist` as its document root. Vite therefore uses its normal `/assets/` URLs for entry scripts, lazy chunks, and CSS. Copy the built index into that document root without a `sed` rewrite. Replace only the main site `assets/`, `index.html`, and `.htaccess` inside it. Preserve `nexus/`, `MoveIITD/`, and `GateEntry/`; never replace the whole document root. Do not copy the repository, private data, or the `work` directory into the web root.
6. Clean obsolete main-site assets from the public build directory, rather than merely overlaying files. In particular the previous `DayScholars-B8Ni9esb.js` contains the full list and must no longer be served. Audit any `/assets/` aliases or duplicate static roots too. Replace only the main-site `assets/` directory and entry files inside the document root. The document root itself contains the other portals and must never be replaced or deleted. Public static directories need mode 0755 and files 0644; keep private data directories 0700 and records 0600. Invalidate any external cache for the old data bundle if applicable.
7. Test the real flow on the SAC URL with an IITD student account: sign in, verify the expected entry/hostel, reload, sign out, verify access is denied afterward, and check a second account sees only its own record. Check existing Nexus authority/complaint login and MoveIITD navigation. Verify old data-containing assets return 404/410 (not the list).

Do not declare real IITD sign-in verified until step 7 passes. If rollback is needed, preserve the private access requirement: use a maintenance screen for Day Scholars rather than restoring the old public directory listing. Other site functionality can be restored independently.

## Verified server layout (2 December 2026)

- Apache DocumentRoot: `/var/www/sac/https/html/dist`
- Nexus code: `/var/www/sac/https/nexus-backend`
- Nexus backend port: `5010`
- PM2 app: `nexus-backend`, one fork-mode process
- PM2 HOME: `/var/www/sac/https/nexus-backend/.home`
- PM2_HOME: `/var/www/sac/https/nexus-backend/.home/.pm2`
- Nexus callback/routes/OAuth source hashes exactly match prepared base commit `94e1c6f`.
- Use `backend/private/day-scholars.json` (not inside the document root), mode 0600, directory 0700.
- No Apache proxy change is required: Nexus handles its API routing already.

## Deployed release

Deployed to the Badal VM on 2 December 2026:

- Main-site application release: `87c84acd72dabc389bfb4cf5b1580a7ba62a6164`.
- Nexus extension: `83367cf11418f438d43ea8c1aee5d860c095f5bb` on `deploy/sqlite`.
- Main `master` was fast-forwarded to `deploy/csc-upload`; both branches are kept aligned.
- Private data installed at `/var/www/sac/https/nexus-backend/private/day-scholars.json` with 0700 parent/0600 file permissions; the existing environment and credentials were preserved.
- Backups and retired assets are outside the document root at `/var/www/sac/https/.day-scholars-release-20261202` (0700).
- Nexus restarted through its existing PM2 process; health check passed.
- All 127 production build files were verified by SHA-256. Nexus, MoveIITD and GateEntry entry files were preserved byte-for-byte.
- Public homepage and Day Scholars return the current build; the three existing portals return 200; unauthenticated personal-record access returns 401 with no-store.
- The three previously deployed data-bearing Day Scholars bundles now return 404.
- OAuth start returns the IITD authorization handoff and a Secure, HttpOnly browser-binding cookie.
- The 16 local tests passed. An additional smoke test on the server's Node 18 runtime verified synthetic login, own-record selection, replay rejection, logout revocation and all 5,127 data rows using installed production dependencies.
- Real student sign-in and confirmation of the displayed hostel remain for the user to test.
