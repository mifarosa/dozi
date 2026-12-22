import { createElement } from 'react';
import { registerRootComponent } from 'expo';

// The web app's modules read their data from localStorage when they start, so a stand-in for it is
// filled from the phone's storage first and only then is the app loaded.
import { installLocalStorage } from './src/storage';

installLocalStorage().then(() => {
  const App = require('./App').default;
  registerRootComponent(() => createElement(App));
});
