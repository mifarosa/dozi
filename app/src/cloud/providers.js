// The sign-ins this build has: Sign in with Apple (iOS) and Google. A native package that is not in the build leaves
// its provider out (null) instead of breaking the app. Apple requires its own sign-in whenever another one is offered.
import { Platform } from 'react-native';
import { GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID } from './authConfig';

const coded = (code) => Object.assign(new Error(code), { code });
const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

function appleProvider(AppleAuthentication, Crypto) {
  return {
    async available() {
      try { return await AppleAuthentication.isAvailableAsync(); } catch { return false; }
    },
    // Apple gets a hash of a random string and Firebase the string itself, so a stolen token cannot be reused.
    async getCredential(authApi) {
      const rawNonce = toHex(Crypto.getRandomBytes(16));
      const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      let result;
      try {
        result = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
          nonce,
        });
      } catch (error) {
        throw error?.code === 'ERR_REQUEST_CANCELED' ? coded('sign-in-cancelled') : error;
      }
      if (!result?.identityToken) throw coded('apple-no-token');
      const credential = new authApi.OAuthProvider('apple.com').credential({ idToken: result.identityToken, rawNonce });
      return { credential, authorizationCode: result.authorizationCode };
    },
  };
}

function googleProvider(GoogleSignin, cancelCode) {
  return {
    // iPhone: the iOS client id is enough; Android also needs the web client id of the Firebase project.
    async available() { return Platform.OS === 'ios' ? Boolean(GOOGLE_IOS_CLIENT_ID || GOOGLE_WEB_CLIENT_ID) : Boolean(GOOGLE_WEB_CLIENT_ID); },
    async getCredential(authApi) {
      GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID || undefined, iosClientId: GOOGLE_IOS_CLIENT_ID || undefined });
      let response;
      try {
        response = await GoogleSignin.signIn();
      } catch (error) {
        throw error?.code === cancelCode ? coded('sign-in-cancelled') : error;
      }
      if (response?.type !== 'success') throw coded('sign-in-cancelled');
      const idToken = response.data?.idToken;
      if (!idToken) throw coded('google-no-token');
      return { credential: authApi.GoogleAuthProvider.credential(idToken) };
    },
  };
}

function make() {
  let apple = null;
  let google = null;
  if (Platform.OS === 'ios') {
    try {
      apple = appleProvider(require('expo-apple-authentication'), require('expo-crypto'));
    } catch { apple = null; }
  }
  try {
    const { GoogleSignin, statusCodes } = require('@react-native-google-signin/google-signin');
    google = googleProvider(GoogleSignin, statusCodes.SIGN_IN_CANCELLED);
  } catch { google = null; }
  return { apple, google };
}

export const providers = make();
