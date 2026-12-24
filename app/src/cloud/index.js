// Cloud backup of the phone app: the same document and the same sync rules as the web app (js/cloudSync.js and
// js/sync.js). One Firestore document per account holds { meds, extras, updatedAt }.
import { state, on, commit, refresh, setMeta, replaceData, setUser } from '../../../js/state.js';
import { normalizeMed } from '../../../js/store.js';
import { decideSync, mergeMeds, mergeExtras } from '../../../js/sync.js';
import { loadFirebase } from './firebase';
import { providers } from './providers';

let user = null;
let unsubscribeDoc = null;
let status = ''; // message key of the short text shown in Settings
const listeners = new Set();

export const cloudStatus = () => ({ user, status });
export const onCloudChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = () => listeners.forEach((fn) => fn());
const setStatus = (key) => { status = key; changed(); };

// Which sign-ins this build offers: [{ id: 'apple' | 'google' }].
export async function availableProviders() {
  const out = [];
  for (const id of ['apple', 'google']) {
    const p = providers[id];
    if (p && (await p.available())) out.push(id);
  }
  return out;
}

async function push() {
  if (!user) return;
  try {
    const { db, store } = await loadFirebase();
    await store.setDoc(store.doc(db, 'users', user.uid), { meds: state.meds, extras: state.extras, updatedAt: state.meta.updatedAt });
    setMeta({ uid: user.uid });
    setStatus('cloud.backedUp');
  } catch {
    // The Firestore SDK keeps the write queued and retries once we are online.
    setStatus('cloud.waiting');
  }
}

function applyRemote(remote) {
  const remoteMeds = remote ? (remote.meds || []).map(normalizeMed) : [];
  const remoteExtras = remote ? remote.extras || [] : [];
  const remoteUpdated = remote ? Number(remote.updatedAt) || 0 : 0;
  const decision = decideSync({
    localUpdated: state.meta.updatedAt,
    localSynced: state.meta.uid === user.uid,
    localCount: state.meds.length + state.extras.length,
    remote: remote && { meds: remoteMeds, extras: remoteExtras, updatedAt: remoteUpdated },
  });
  if (decision === 'pull') {
    replaceData(remoteMeds, remoteExtras);
    setMeta({ updatedAt: remoteUpdated, uid: user.uid });
    setStatus('cloud.loaded');
    refresh();
  } else if (decision === 'merge') {
    state.meds = mergeMeds(state.meds, remoteMeds);
    state.extras = mergeExtras(state.extras, remoteExtras);
    commit();
  } else if (decision === 'push') {
    push();
  } else {
    setMeta({ uid: user.uid });
    setStatus('cloud.backedUp');
  }
}

// Starts listening to who is signed in and to the cloud copy. Safe to call once at start.
export async function startCloud() {
  on('commit', push);
  try {
    const { auth, authApi, db, store } = await loadFirebase();
    authApi.onAuthStateChanged(auth, (next) => {
      if (unsubscribeDoc) unsubscribeDoc();
      unsubscribeDoc = null;
      user = next ? { uid: next.uid, email: next.email } : null;
      status = next ? 'cloud.connecting' : '';
      setUser(user);
      changed();
      if (!next) return;
      unsubscribeDoc = store.onSnapshot(
        store.doc(db, 'users', next.uid),
        (snap) => {
          // Our own not-yet-confirmed write is not news.
          if (snap.metadata.hasPendingWrites) return;
          applyRemote(snap.exists() ? snap.data() : null);
        },
        () => setStatus('cloud.offline'),
      );
    });
  } catch {
    setStatus('cloud.offline');
  }
}

// provider: 'apple' | 'google'. Resolves false when the person backed out.
export async function signIn(provider) {
  const p = providers[provider];
  if (!p) throw Object.assign(new Error('provider-unavailable'), { code: 'provider-unavailable' });
  try {
    const { auth, authApi } = await loadFirebase();
    const { credential } = await p.getCredential(authApi);
    await authApi.signInWithCredential(auth, credential);
    return true;
  } catch (error) {
    if (error?.code === 'sign-in-cancelled') return false;
    setStatus('cloud.signInFailed');
    throw error;
  }
}

export async function signOut() {
  const { auth, authApi } = await loadFirebase();
  await authApi.signOut(auth);
}

// Deleting the account needs a recent sign-in, so the person signs in once more; for an Apple account that also gives
// the code with which Apple is told to revoke its token (Apple requires an app that offers its sign-in to do so).
export async function deleteAccount() {
  const { auth, authApi, db, store } = await loadFirebase();
  const current = auth.currentUser;
  if (!current) return;
  const id = current.providerData?.[0]?.providerId;
  const p = providers[id === 'apple.com' ? 'apple' : 'google'];
  let authorizationCode = null;
  if (p) {
    const again = await p.getCredential(authApi);
    await authApi.reauthenticateWithCredential(current, again.credential);
    authorizationCode = again.authorizationCode ?? null;
  }
  await store.deleteDoc(store.doc(db, 'users', current.uid));
  if (authorizationCode) await authApi.revokeAccessToken(auth, authorizationCode);
  await authApi.deleteUser(auth.currentUser);
  setMeta({ uid: null });
}
