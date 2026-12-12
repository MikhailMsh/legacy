import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/cyrillic-600.css';
import '@fontsource/cormorant-garamond/cyrillic-700.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/pt-sans/cyrillic-400.css';
import '@fontsource/pt-sans/cyrillic-700.css';
import '@fontsource/pt-sans/latin-400.css';
import './ui/styles.css';
import App from './App';
import { useStore } from './store';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// test hook for automated browser checks
(window as unknown as { __legacy: typeof useStore }).__legacy = useStore;
