# 365 Days of Savings — 2027

A personal savings tracker for the **365 Days of Savings Challenge (1 January – 31 December 2027)**.

Track each amount from ₹1 to ₹365, record deposits, monitor your progress, and synchronize your savings across devices using Google Sign-In and Firebase Cloud Firestore.

## ✨ Features

### Savings Tracking
- Track each amount from ₹1 to ₹365 independently.
- Mark individual amounts as completed when saved.
- Record one or more deposits on any calendar date.
- View your total savings and remaining target.
- Track completed and pending amounts.

### Calendar
- Interactive calendar covering the entire year 2027.
- Identify dates on which deposits were made.
- Manually mark missed days.
- Review savings activity by date.

### Dashboard
- Total amount saved.
- Remaining savings target.
- Completed and pending numbers.
- Overall challenge completion percentage.

### Firebase Cloud Synchronization
- Google Sign-In authentication.
- Cloud storage using Firebase Cloud Firestore.
- Automatically synchronize savings data across devices.
- Access your savings progress using the same Google account.
- User-specific data storage protected by Firestore security rules.
- Offline access and synchronization when connectivity returns, subject to application implementation.

### Backup and Restore
- Export savings data as a JSON file.
- Import an existing JSON backup.
- Keep additional backups of your progress.

### Progressive Web App (PWA)
- Responsive mobile-friendly interface.
- Installable on Android, iOS and desktop browsers.
- Service worker support for offline access.
- Application assets can be cached for faster loading.

---

## 🛠️ Technologies Used

- HTML5
- CSS3
- JavaScript
- Firebase Authentication
- Google Sign-In
- Cloud Firestore
- Progressive Web App (PWA)
- Service Workers
- GitHub Pages

---

## 📁 Project Structure

```text
365-savings-2027/
│
├── index.html
├── app.js
├── firebase-config.js
├── firestore.rules
├── sw.js
├── manifest.webmanifest
├── icon.svg
└── README.md