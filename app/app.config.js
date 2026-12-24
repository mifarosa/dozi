// app.json plus the sign-in plugins. Google's sign-in needs the ids of the Firebase project in auth-config.json
// (they are public identifiers, not secrets; see RELEASE.md). While they are empty Google's button stays hidden
// and its plugin is left out. Sign in with Apple needs no ids.
const auth = require('./auth-config.json');

module.exports = ({ config }) => {
  const plugins = [...(config.plugins || []), 'expo-apple-authentication'];
  if (auth.googleIosUrlScheme) {
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: auth.googleIosUrlScheme }]);
  }
  return { ...config, ios: { ...config.ios, usesAppleSignIn: true }, plugins };
};
