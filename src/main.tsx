import '@fontsource-variable/inter';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/700.css';

import './data/instanceId';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { signInAsTestUser } from './data/auth';
import { startAnalytics, usesEmulators } from './data/firebase';
import { App } from './ui/App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

startAnalytics();

if (usesEmulators) {
  // Lets end-to-end tests sign in without Google's popup. Never in production builds.
  Object.assign(window, { trunfoTest: { signIn: signInAsTestUser } });
}
