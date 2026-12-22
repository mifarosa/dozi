// Firebase for the phone: the same project and document as the web app (js/cloud.js), with the sign-in kept on the
// phone and a connection that works behind any network. Loaded only when it is needed.
import { initializeApp } from 'firebase/app';
import * as authApi from 'firebase/auth';
import * as store from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseConfig } from '../../../js/firebase-config.js';

let loading = null;

export function loadFirebase() {
  loading ??= Promise.resolve()
    .then(() => {
      const app = initializeApp(firebaseConfig);
      let auth;
      try {
        // The phone's storage keeps who is signed in, so the next start picks it up.
        auth = authApi.initializeAuth(app, { persistence: authApi.getReactNativePersistence(AsyncStorage) });
      } catch {
        // Already set up (a reload while developing), or the web build used for screenshots.
        auth = authApi.getAuth(app);
      }
      return {
        app, auth, authApi, store,
        // Long polling: the streaming connection of the browser does not run on a phone.
        db: store.initializeFirestore(app, { experimentalForceLongPolling: true }),
      };
    })
    .catch((error) => { loading = null; throw error; });
  return loading;
}
