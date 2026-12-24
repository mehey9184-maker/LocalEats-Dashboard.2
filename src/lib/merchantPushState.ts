// Shared with the FCM worker. A browser can authorize only one installation.
const STATE = "localeats-merchant-push-state-v1";
const PATH = "/__localeats-merchant-push-state";
const SIGN_OUT = STATE + ":sign-out:";
const REVOKE = "localeats-merchant-push-revoke:";
export const installationKey = (uid: string) => "localeats-merchant-push-installation:" + uid;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Installation = {uid: string; installation: string; enabled: boolean};
const stateLock = <T>(run: () => Promise<T>) => navigator.locks.request(STATE, run);

async function readState(): Promise<Installation | undefined> {
  return (await caches.match(PATH, {cacheName: STATE}))?.json();
}
async function writeState(value: Installation) {
  await (await caches.open(STATE)).put(PATH, new Response(JSON.stringify(value)));
}
function queueRevocation(uid: string, id: string | null | undefined) {
  if (id && UUID.test(id)) localStorage.setItem(REVOKE + uid + ":" + id, id);
}

export async function retryPushRevocations(uid: string, revoke: (id: string) => Promise<boolean>) {
  if (!navigator.onLine || !navigator.locks) return;
  const prefix = REVOKE + uid + ":";
  for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
    const id = key.slice(prefix.length);
    if (!UUID.test(id)) continue;
    await navigator.locks.request(STATE + ":" + id, {ifAvailable: true}, async lock => {
      if (lock && localStorage.getItem(key) && await revoke(id)) localStorage.removeItem(key);
    });
  }
}

export async function beginPushRegistration(uid: string, explicit: boolean, isCurrent: () => boolean) {
  const generation = localStorage.getItem(SIGN_OUT + uid);
  return stateLock(async () => {
    if (generation !== localStorage.getItem(SIGN_OUT + uid) || !isCurrent()) return;
    const saved = localStorage.getItem(installationKey(uid));
    if (!explicit && (!saved || !UUID.test(saved))) return;
    const state = await readState();
    if (state?.uid === uid && (explicit || state.installation === saved)) return state;
    if (state) {
      queueRevocation(state.uid, state.installation);
      localStorage.removeItem(installationKey(state.uid));
    }
    // Reuse a legacy installation only for its original account. Installations
    // invalidated by sign-out must never be reused, even after signing back in.
    const installation = saved && UUID.test(saved) && !localStorage.getItem(REVOKE + uid + ":" + saved)
      ? saved : crypto.randomUUID();
    const next = {uid, installation, enabled: false};
    await writeState(next);
    return next;
  });
}

export async function confirmPushRegistration(
  attempt: Installation, isCurrent: () => boolean, register: (canSend: () => Promise<boolean>) => Promise<boolean>,
) {
  const matches = async () => {
    const state = await readState();
    return isCurrent() && state?.uid === attempt.uid && state.installation === attempt.installation;
  };
  // Serialize PUT and cleanup for this installation without holding the display
  // lock during a network call. A late PUT cannot reauthorize the worker.
  return navigator.locks.request(STATE + ":" + attempt.installation, async () => {
    if (!await matches() || !await register(matches)) return false;
    return stateLock(async () => {
      if (!await matches()) return false;
      await writeState({...attempt, enabled: true});
      localStorage.setItem(installationKey(attempt.uid), attempt.installation);
      return true;
    });
  });
}

async function invalidate(uid: string, all: boolean) {
  const state = typeof caches === "undefined" ? undefined : await readState();
  if (state && (all || state.uid === uid)) {
    await caches.delete(STATE);
    queueRevocation(state.uid, state.installation);
    localStorage.removeItem(installationKey(state.uid));
  }
  queueRevocation(uid, localStorage.getItem(installationKey(uid)));
  localStorage.removeItem(installationKey(uid));
  const registration = await navigator.serviceWorker?.getRegistration("/firebase-cloud-messaging-push-scope/").catch(() => undefined);
  const alerts = await registration?.getNotifications().catch(() => []);
  for (const alert of alerts ?? []) {
    if (alert.data?.type === "pickup_new_order" || alert.tag.startsWith("localeats-push-test-")) alert.close();
  }
}

export function reconcileMerchantPush(uid: string | undefined, isCurrent: () => boolean) {
  if (!navigator.locks || typeof caches === "undefined") return;
  return stateLock(async () => {
    const state = await readState();
    if (isCurrent() && state && state.uid !== uid) await invalidate(state.uid, false);
  });
}

export function clearMerchantPush(uid: string) {
  return stateLock(() => invalidate(uid, false));
}

export async function signOutWithMerchantPush(uid: string, signOut: () => Promise<unknown>, revoke: (id: string) => Promise<boolean>) {
  const run = async () => {
    // Keep other tabs from committing a registration while auth is clearing.
    await invalidate(uid, true);
    if (navigator.onLine && navigator.locks) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([retryPushRevocations(uid, revoke).catch(() => {}),
          new Promise(resolve => { timeout = setTimeout(resolve, 1200); })]);
      } finally {
        clearTimeout(timeout);
      }
    }
    try {
      await signOut();
    } finally {
      // Reject registration requests queued by another tab during sign-out,
      // even if Firebase has not yet delivered its cross-tab auth update.
      if (navigator.locks) localStorage.setItem(SIGN_OUT + uid, crypto.randomUUID());
    }
  };
  return navigator.locks ? stateLock(run) : run();
}
