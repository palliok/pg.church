import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import ChurchProvider from './api/ChurchProvider.jsx';
import { registerPushWorker } from './api/push.js';
import { getLang, translatePage } from './i18n.js';
import { listenInstallPrompt } from './install.js';
import './styles/global.css';
import './styles/pages.css';
import './styles/story.css';
import './styles/story-film.css';

function Root() {
  useEffect(() => translatePage(), []);
  return (
    <ChurchProvider>
      <App />
    </ChurchProvider>
  );
}

registerPushWorker();
listenInstallPrompt();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={getLang() === 'ru' ? '/' : `/${getLang()}`}>
      <Root />
    </BrowserRouter>
  </StrictMode>,
);
