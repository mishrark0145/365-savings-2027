# 365 Days of Savings — 2027

A personal, offline-friendly savings tracker for the 1 Jan–31 Dec 2027 challenge.

## Features
- Track each amount from ₹1 to ₹365 independently.
- Record one or more deposits on any calendar date.
- Calendar view with deposit days and manually marked missed days.
- Progress, saved total, remaining amount and numbers left.
- Export/import JSON backups.
- Responsive mobile layout and installable PWA when hosted over HTTPS.

## Run locally
Open `index.html` in a browser. Tracking works locally. For install/offline PWA features, host the folder on an HTTPS static host such as GitHub Pages.

## Publish free with GitHub Pages
1. Create a GitHub account and a new **public** repository, e.g. `365-savings-2027`.
2. Upload all files in this folder to the repository root.
3. Open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for the published URL shown on the Pages screen.
6. Open that URL on your phone. Android Chrome: menu (⋮) → **Install app** or **Add to Home screen**. iPhone Safari: Share → **Add to Home Screen**.

## Important data note
Progress is stored in browser local storage on the device. It is not synced between devices. Use **Export backup** regularly and keep the JSON file somewhere safe. Import it on the same or another device to restore progress.

## Reminder note
This version does not schedule notifications. Keep your existing Google Calendar reminder.
