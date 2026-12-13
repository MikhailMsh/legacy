import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/alegreya-sc/cyrillic-500.css';
import '@fontsource/alegreya-sc/cyrillic-700.css';
import '@fontsource/alegreya-sc/latin-700.css';
import '@fontsource/alegreya-sans/cyrillic-400.css';
import '@fontsource/alegreya-sans/cyrillic-500.css';
import '@fontsource/alegreya-sans/cyrillic-700.css';
import '@fontsource/alegreya-sans/latin-400.css';
import './ui/styles.css';
import App from './App';
import { useStore } from './store';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// test hook for automated browser checks
(window as unknown as { __legacy: typeof useStore }).__legacy = useStore;
