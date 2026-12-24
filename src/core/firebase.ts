import { initializeApp } from 'firebase/app';
import { getAuth, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let unlinkedOnce = false;

/**
 * Unlinks and clears any legacy Firebase Google Sign-In session cached in the browser.
 * Progression and settings remain stored locally in localStorage.
 */
export async function unlinkGoogleAccount(): Promise<void> {
  if (unlinkedOnce) return;
  unlinkedOnce = true;
  try {
    sessionStorage.removeItem('ashfall_guest_skip');
  } catch {
    // ignore storage access issues
  }
  try {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // ignore if auth was never initialized or offline
  }
}
