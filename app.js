import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, onSnapshot, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

(() => {
  const START = '2027-01-01', END = '2027-12-31', TOTAL = 66795, KEY = 'savings365_2027_v1';
  const $ = id => document.getElementById(id);
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const within = d => typeof d === 'string' && d >= START && d <= END;
  const iso = (y, m, day) => `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const money = n => '₹' + Number(n).toLocaleString('en-IN');

  let data = load(), month = 0, filter = 'all', query = '', modalAction = null, deferredPrompt = null;
  let currentUser = null, unsubscribeCloud = null, cloudTimer = null, applyingCloud = false;
  let auth, db, firebaseReady = false;

  function load() {
    try {
      const x = JSON.parse(localStorage.getItem(KEY));
      return validData(x) ? x : emptyData();
    } catch {
      return emptyData();
    }
  }
  function emptyData() { return { version: 1, deposits: {}, missed: {} }; }
  function validData(x) {
    if (!x || x.version !== 1 || !x.deposits || typeof x.deposits !== 'object' || !x.missed || typeof x.missed !== 'object') return false;
    for (const [n, v] of Object.entries(x.deposits)) {
      if (!/^\d+$/.test(n) || +n < 1 || +n > 365 || !v || !within(v.date)) return false;
    }
    for (const k of Object.keys(x.missed)) {
      if (!within(k)) return false;
    }
    return true;
  }
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('Local save failed', e); }
  }
  function persist() { saveLocal(); render(); scheduleCloudSave(); }
  function toast(msg) {
    $('toast').textContent = msg;
    $('toast').classList.add('show');
    setTimeout(() => $('toast').classList.remove('show'), 4000);
  }
  function setSync(message) { $('syncState').textContent = message; }
  function paidSet() { return new Set(Object.keys(data.deposits).map(Number)); }

  function renderStats() {
    const ids = paidSet(), saved = [...ids].reduce((a, b) => a + b, 0), pct = saved / TOTAL * 100, now = todayISO();
    let left = 365;
    if (now > END) left = 0;
    else if (now >= START) {
      const d = new Date(now + 'T12:00:00');
      left = Math.max(0, Math.ceil((new Date(END + 'T12:00:00') - d) / 86400000) + 1);
    }
    $('totalSaved').textContent = money(saved);
    $('remainingAmount').textContent = money(TOTAL - saved);
    $('paidDays').textContent = ids.size;
    $('paidCount').textContent = `${ids.size} of 365 amounts saved`;
    $('remainingPct').textContent = money(TOTAL - saved) + ' to go';
    $('progressFill').style.width = pct + '%';
    $('percentPill').textContent = pct.toFixed(1) + '% complete';
    $('daysLeft').textContent = left;
    $('todayLabel').textContent = now < START
      ? 'Starts 1 Jan 2027'
      : now > END
        ? 'Challenge ended'
        : 'Today · ' + new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  function renderCalendar() {
    const y = 2027, m = month, first = new Date(y, m, 1).getDay(), offset = (first + 6) % 7;
    const count = new Date(y, m + 1, 0).getDate(), now = todayISO(), cal = $('calendar');
    $('monthTitle').textContent = new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    cal.innerHTML = '';
    ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].forEach(w => {
      const e = document.createElement('div');
      e.className = 'weekday';
      e.textContent = w;
      cal.append(e);
    });
    for (let i = 0; i < offset; i++) {
      const e = document.createElement('div');
      e.className = 'day empty';
      cal.append(e);
    }
    for (let d = 1; d <= count; d++) {
      const key = iso(y, m, d);
      const items = Object.entries(data.deposits).filter(([n, v]) => v.date === key);
      const isMiss = !!data.missed[key], isFuture = key > now;
      const b = document.createElement('button');
      b.className = 'day' + (items.length ? ' done' : isMiss ? ' missed' : isFuture ? ' future' : '') + (key === now ? ' today' : '');
      b.innerHTML = `<span class="num">${d}</span><span class="mark">${items.length ? items.length + ' paid' : isMiss ? 'MISSED' : isFuture ? '' : '—'}</span>`;
      b.title = items.length ? items.map(([n]) => '₹' + n).join(', ') : isMiss ? 'Marked missed' : 'Open date';
      b.addEventListener('click', () => openDay(key));
      cal.append(b);
    }
  }

  function renderGrid() {
    const ids = paidSet(), grid = $('numberGrid');
    grid.innerHTML = '';
    for (let n = 1; n <= 365; n++) {
      if (query && !String(n).includes(query)) continue;
      if (filter === 'paid' && !ids.has(n)) continue;
      if (filter === 'pending' && ids.has(n)) continue;
      const b = document.createElement('button');
      b.className = 'numcard' + (ids.has(n) ? ' paid' : '');
      b.innerHTML = `<b>${n}</b><small>${ids.has(n) ? '✓ SAVED' : 'ADD'}</small>`;
      b.title = ids.has(n) ? `₹${n} deposited on ${data.deposits[n].date}` : `Record ₹${n}`;
      b.addEventListener('click', () => ids.has(n) ? openExisting(n) : openDeposit(n));
      grid.append(b);
    }
  }

  function render() { renderStats(); renderCalendar(); renderGrid(); }

  function openModal(title, sub, body, action, label = 'Save') {
    $('modalTitle').textContent = title;
    $('modalSub').textContent = sub;
    $('modalBody').innerHTML = body;
    $('saveModal').textContent = label;
    modalAction = action;
    $('modalBack').classList.add('show');
  }
  function closeModal() { $('modalBack').classList.remove('show'); modalAction = null; }

  function openDeposit(n) {
    const today = todayISO(), defaultDate = today < START ? START : today > END ? END : today;
    openModal(
      'Record ₹' + n + ' deposit',
      'Choose the date you deposited this amount.',
      `<label class="field"><span>DEPOSIT DATE</span><input id="depositDate" type="date" min="${START}" max="${END}" value="${defaultDate}"></label><label class="field"><span>OPTIONAL NOTE</span><input id="depositNote" maxlength="100" placeholder="e.g. transferred to Flexi RD"></label>`,
      () => {
        const date = $('depositDate').value;
        if (!within(date)) { toast('Choose a date in 2027'); return false; }
        data.deposits[n] = { date, note: $('depositNote').value.trim() };
        delete data.missed[date];
        persist();
        toast('₹' + n + ' marked as deposited');
        closeModal();
        return true;
      }
    );
  }

  function openExisting(n) {
    const v = data.deposits[n];
    openModal(
      '₹' + n + ' is saved',
      'Deposited on ' + v.date + (v.note ? ' · ' + v.note : ''),
      '<p style="margin:8px 0 0">You can remove this entry if it was added by mistake.</p>',
      () => {
        delete data.deposits[n];
        persist();
        toast('Deposit removed');
        closeModal();
        return true;
      },
      'Remove deposit'
    );
  }

  function openDay(key) {
    const items = Object.entries(data.deposits).filter(([n, v]) => v.date === key);
    const isMiss = !!data.missed[key], past = key < todayISO();
    const list = items.length
      ? '<p><b>Deposits recorded:</b> ' + items.map(([n]) => '₹' + n).join(', ') + '</p>'
      : '<p>No deposits recorded for this date.</p>';
    let controls = '';
    if (!items.length && past) {
      controls = `<p>You can mark this date as missed, or leave it unmarked and add a deposit later.</p><button type="button" class="btn ${isMiss ? 'secondary' : 'danger'}" id="toggleMiss">${isMiss ? 'Undo missed status' : 'Mark as missed'}</button>`;
    } else if (isMiss) {
      controls = '<p>This date is marked missed.</p><button type="button" class="btn secondary" id="toggleMiss">Undo missed status</button>';
    }
    openModal(
      new Date(key + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      'Daily activity',
      list + controls,
      () => { closeModal(); return true; },
      'Done'
    );
    const t = $('toggleMiss');
    if (t) t.onclick = () => {
      if (data.missed[key]) delete data.missed[key];
      else data.missed[key] = true;
      persist();
      const missed = !!data.missed[key];
      closeModal();
      toast(missed ? 'Day marked missed' : 'Missed status removed');
    };
  }

  function updateAuthUI() {
    const signed = !!currentUser;
    $('signInBtn').hidden = signed;
    $('signOutBtn').hidden = !signed;
    $('authTitle').textContent = signed ? (currentUser.displayName || 'Signed in with Google') : 'Sync your savings across devices';
    $('authEmail').textContent = signed ? (currentUser.email || 'Google account connected') : 'Sign in with Google to enable secure cloud backup.';
    $('userAvatar').textContent = signed ? (currentUser.displayName || currentUser.email || 'G').trim().charAt(0).toUpperCase() : 'G';
  }

  function scheduleCloudSave() {
    if (!currentUser || !firebaseReady || applyingCloud) return;
    clearTimeout(cloudTimer);
    setSync('Changes saved on this device · Syncing…');
    cloudTimer = setTimeout(writeCloud, 500);
  }

  async function writeCloud() {
    if (!currentUser || !firebaseReady) return;
    const uid = currentUser.uid;
    const payload = { version: 1, deposits: data.deposits, missed: data.missed, updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, 'users', uid, 'challenges', '2027'), payload);
      setSync('Synced to cloud · ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (e) {
      console.error(e);
      setSync('Offline or sync error · Changes are saved locally and will retry');
    }
  }

  function attachCloudListener(user, localFallback) {
    if (unsubscribeCloud) { unsubscribeCloud(); unsubscribeCloud = null; }
    const ref = doc(db, 'users', user.uid, 'challenges', '2027');
    setSync('Connecting to your private cloud data…');
    unsubscribeCloud = onSnapshot(ref, { includeMetadataChanges: true }, async snap => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) {
        const seed = validData(localFallback) ? localFallback : emptyData();
        try {
          await setDoc(ref, { version: 1, deposits: seed.deposits, missed: seed.missed, updatedAt: serverTimestamp() });
        } catch (e) {
          console.error(e);
          setSync('Waiting for connection · Local data is safe');
        }
        return;
      }
      const cloud = snap.data();
      const next = { version: 1, deposits: cloud.deposits || {}, missed: cloud.missed || {} };
      if (!validData(next)) {
        setSync('Cloud data format needs attention');
        console.error('Unexpected Firestore data format', cloud);
        return;
      }
      applyingCloud = true;
      data = next;
      saveLocal();
      render();
      applyingCloud = false;
      setSync(snap.metadata.fromCache ? 'Using cached cloud data · Will sync when online' : 'All changes synced · Cloud is up to date');
    }, error => {
      console.error(error);
      setSync('Cloud connection issue · Local changes remain available');
    });
  }

  async function handleAuth(user) {
    const wasSignedIn = !!currentUser;
    if (unsubscribeCloud) { unsubscribeCloud(); unsubscribeCloud = null; }
    clearTimeout(cloudTimer);
    currentUser = user;
    updateAuthUI();

    if (!user) {
      if (wasSignedIn) {
        data = emptyData();
        saveLocal();
        render();
      }
      setSync('Not signed in · Local data only');
      return;
    }

    const localSnapshot = { version: 1, deposits: { ...data.deposits }, missed: { ...data.missed } };
    setSync('Loading your 2027 savings from the cloud…');
    attachCloudListener(user, localSnapshot);
  }

  async function signIn() {
    if (!firebaseReady || !auth) {
      setSync('Firebase is not ready yet · Reload and try again');
      return;
    }
    const btn = $('signInBtn');
    const originalLabel = btn.textContent;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    btn.disabled = true;
    btn.textContent = 'Signing in…';
    setSync('Opening Google sign-in…');

    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      console.error('Google sign-in error:', e);
      if (e.code === 'auth/popup-blocked') {
        if (location.hostname === firebaseConfig.authDomain) {
          try {
            await signInWithRedirect(auth, provider);
            return;
          } catch (err) {
            console.error('Redirect sign-in error:', err);
            const msg = `Sign-in failed (${err.code || 'redirect'}): ${err.message}`;
            setSync(msg);
            toast(msg);
          }
        } else {
          const msg = 'Pop-up was blocked · Allow pop-ups for this site and tap Sign in again';
          setSync(msg);
          toast(msg);
        }
      } else if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
        setSync('Sign-in cancelled · Local data only');
      } else {
        const msg = `Google sign-in failed (${e.code || 'unknown'}): ${e.message || 'Check Firebase console settings'}`;
        setSync(msg);
        toast(msg);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  }

  async function logout() {
    try {
      await signOut(auth);
      toast('Signed out');
    } catch (e) {
      toast('Could not sign out: ' + e.message);
    }
  }

  async function initializeFirebase() {
    const missing = Object.values(firebaseConfig).some(v => typeof v !== 'string' || !v || v.startsWith('YOUR_'));
    if (missing) {
      setSync('Firebase setup required · Add your project config in firebase-config.js');
      $('signInBtn').disabled = true;
      $('signInBtn').textContent = 'Firebase setup required';
      return;
    }
    try {
      const app = initializeApp(firebaseConfig);
      auth = getAuth(app);
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
      firebaseReady = true;

      try {
        await getRedirectResult(auth);
      } catch (e) {
        console.error('Redirect result error:', e);
        const msg = `Google sign-in issue (${e.code || 'redirect'}): ${e.message}`;
        setSync(msg);
        toast(msg);
      }

      onAuthStateChanged(auth, handleAuth);
    } catch (e) {
      console.error(e);
      setSync('Firebase initialization failed · Check firebase-config.js');
      $('signInBtn').disabled = true;
    }
  }

  $('prevMonth').onclick = () => { month = (month + 11) % 12; renderCalendar(); };
  $('nextMonth').onclick = () => { month = (month + 1) % 12; renderCalendar(); };
  document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => {
    filter = b.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('active', x === b));
    renderGrid();
  });
  $('search').oninput = e => { query = e.target.value.trim(); renderGrid(); };
  $('cancelModal').onclick = closeModal;
  $('modalBack').onclick = e => { if (e.target === $('modalBack')) closeModal(); };
  $('saveModal').onclick = () => { if (modalAction) modalAction(); };
  $('signInBtn').onclick = signIn;
  $('signOutBtn').onclick = logout;
  $('exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '365-savings-backup-2027.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup exported');
  };
  $('importBtn').onclick = () => $('fileInput').click();
  $('fileInput').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const x = JSON.parse(await f.text());
      if (!validData(x)) throw Error();
      data = x;
      persist();
      toast('Backup restored');
    } catch {
      alert('That file does not look like a valid 365 Savings backup.');
    }
    e.target.value = '';
  };
  $('resetBtn').onclick = () => {
    if (confirm('Reset all saved deposits and missed-day marks? Export a backup first if you want to keep your progress.')) {
      data = emptyData();
      persist();
      toast('Challenge reset');
    }
  };
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    $('installBtn').hidden = false;
  });
  $('installBtn').onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $('installBtn').hidden = true;
  };
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
  render();
  initializeFirebase();
})();