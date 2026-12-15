import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary.tsx';
import { LanguageProvider } from './lib/i18n.tsx';
import { installGlobalErrorListeners } from './lib/selfHealingGuard.ts';
import './index.css';

installGlobalErrorListeners();

createRoot(document.getElementById('root')!).render(
  <GlobalErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </GlobalErrorBoundary>
);
