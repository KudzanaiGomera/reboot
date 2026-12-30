# REBOOT

REBOOT is a free, private, mobile-first digital wellness PWA. It helps people create calmer routines through habit tracking, focus sessions, detox challenges, progress views and journaling.

> “Dopamine detox” is an informal wellness concept, not a literal process of removing dopamine from the brain.

## Run locally

REBOOT is a static application. Serve its folder through any local static server because service workers require HTTP(S):

```sh
python -m http.server 8080
```

Then open `http://localhost:8080`. Node.js is not required at runtime.

## Features

- Responsive landing page and dark/light themes
- Optional personalized onboarding
- Dashboard and daily habit tracking
- 25, 45, 60-minute and custom focus timers
- Five restartable detox challenges
- Local progress and focus analytics
- Daily journal
- JSON data export/import and clear-data controls
- Installable PWA, offline fallback and cached essential assets

Application data is stored in LocalStorage as an offline cache. Cloudflare Workers with Firebase Authentication and D1 enable account login and cross-device synchronization.

## Cloudflare login and database persistence

REBOOT runs as a Cloudflare Worker with Firebase Authentication and D1 for private per-account data.

1. Create a D1 database named `reboot`.
2. Bind it to the Worker as `DB`.
3. Apply `migrations/0001_create_user_state.sql`.
4. Configure Firebase Authentication and add the Worker hostname to Firebase Authorized domains.
5. Deploy with `npx.cmd --yes wrangler@latest deploy`.
6. Sign in in the app; authenticated account state is stored in D1.

The application remains usable in local/static mode without cloud bindings. In cloud mode, sign-in and sign-out are handled by Firebase, and account state is stored in D1. Browser notifications are opt-in and are used for focus-session and challenge completion.

For local Worker development, run `npx.cmd --yes wrangler@latest dev`.

## Cloudflare Worker deployment

Authenticate and deploy from the repository:

```sh
npx.cmd --yes wrangler@latest login
npx.cmd --yes wrangler@latest deploy
```

The live frontend is served from the `reboot` Worker, and `/api/*` handles authenticated D1 persistence.

## PWA notes

Workers HTTPS is suitable for service workers. The manifest and service worker use repository-relative paths. Unregistering old service workers in browser developer tools can help when testing cache changes locally.

## Privacy

REBOOT's static/local mode has no account or backend. Cloudflare deployments use Firebase for login and D1 for account synchronization. Browser notifications are optional and require explicit permission. Clear all data from the in-app Settings page whenever needed.

## License

GNU General Public License v3.0. See [LICENSE](LICENSE).
