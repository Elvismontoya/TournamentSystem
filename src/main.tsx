// The fonts are served by the site itself (not Google Fonts): a visit only connects to our own
// servers, and no visitor's address goes to a third party.
import '@fontsource/anton/400.css';
import '@fontsource/host-grotesk/400.css';
import '@fontsource/host-grotesk/500.css';
import '@fontsource/host-grotesk/600.css';
import '@fontsource/host-grotesk/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { TooltipLayer } from './components/TooltipLayer.tsx';
import { ToastProvider } from './components/toast/ToastProvider.tsx';
import { AuthProvider } from './features/auth/AuthProvider.tsx';
import './index.css';
import { router } from './router.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('No se encontró el elemento #root');
}

createRoot(rootElement).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <TooltipLayer />
    </ToastProvider>
  </StrictMode>,
);
