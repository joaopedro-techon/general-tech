import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

if (import.meta.env.DEV) {
  void import('./db/devConsole').then(({ exposeDevConsole }) => exposeDevConsole());
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Elemento #root não encontrado.');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
