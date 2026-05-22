import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request explicit Google Sheets and Google Drive permissions
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive');

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory or localStorage.
let cachedAccessToken: string | null = typeof window !== 'undefined' ? localStorage.getItem('smii_google_access_token') : null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: any, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Try to instantly load cached credentials from localStorage to avoid loading lag
  if (typeof window !== 'undefined') {
    const savedToken = localStorage.getItem('smii_google_access_token');
    const savedUserStr = localStorage.getItem('smii_google_user');
    if (savedToken && savedUserStr) {
      cachedAccessToken = savedToken;
      try {
        const parsedUser = JSON.parse(savedUserStr);
        if (onAuthSuccess) {
          onAuthSuccess(parsedUser, savedToken);
        }
      } catch (e) {
        console.error("Fail to parse stored session user:", e);
      }
    }
  }

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      // Restore access token from localStorage if present
      const savedToken = typeof window !== 'undefined' ? localStorage.getItem('smii_google_access_token') : null;
      if (savedToken) {
        cachedAccessToken = savedToken;
        const userObj = {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL
        };
        localStorage.setItem('smii_google_user', JSON.stringify(userObj));
        if (onAuthSuccess) {
          onAuthSuccess(userObj, savedToken);
        }
      }
    } else {
      // Avoid aggressively deleting Google token. Only clear if not in localStorage.
      const savedToken = typeof window !== 'undefined' ? localStorage.getItem('smii_google_access_token') : null;
      if (!savedToken) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: any; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal mendapatkan token akses dari Google Authentication');
    }

    cachedAccessToken = credential.accessToken;
    const userObj = {
      uid: result.user.uid,
      displayName: result.user.displayName,
      email: result.user.email,
      photoURL: result.user.photoURL
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem('smii_google_access_token', credential.accessToken);
      localStorage.setItem('smii_google_user', JSON.stringify(userObj));
    }
    return { user: userObj, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  if (!cachedAccessToken && typeof window !== 'undefined') {
    cachedAccessToken = localStorage.getItem('smii_google_access_token');
  }
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('smii_google_access_token');
    localStorage.removeItem('smii_google_user');
  }
};
