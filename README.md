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

All application data is stored in LocalStorage in the current browser/device. It is not automatically synchronized.

## GitHub Pages deployment

1. Create a GitHub repository and upload this project (including `.github/workflows/deploy.yml`).
2. Push to the `main` branch.
3. In **Repository Settings → Pages**, set **Source** to **GitHub Actions**.
4. Open the **Actions** tab. The “Deploy REBOOT to GitHub Pages” workflow will publish the repository.
5. Use the URL shown by the workflow or the Pages settings (normally `https://<owner>.github.io/<repository>/`).
6. To update, commit and push changes to `main`; the workflow runs again.

The application uses relative paths and is intended for a project-subdirectory GitHub Pages URL. Configure Pages before sharing the URL, and allow a few minutes for DNS and certificate propagation.

## PWA notes

GitHub Pages HTTPS is suitable for service workers. The manifest and service worker use repository-relative paths and the service worker has a repository-root scope when deployed from the project root. Unregistering old service workers in browser developer tools can help when testing cache changes locally.

## Privacy

REBOOT has no account, backend, advertising or analytics. Browser notifications are optional and only requested in connection with timer completion. Clear all data from the in-app Settings page whenever needed.

## License

GNU General Public License v3.0. See [LICENSE](LICENSE).
