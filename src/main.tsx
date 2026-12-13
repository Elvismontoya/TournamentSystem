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
