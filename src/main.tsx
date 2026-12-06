import { StrictMode } from 'react';
import { preload } from 'react-dom';
import { createRoot } from 'react-dom/client';
import App from './App';
import { fruits } from './game';
import './index.css';

for (const fruit of fruits) {
  preload(`${import.meta.env.BASE_URL}art/fruit/${fruit.art}.webp`, { as: 'image' });
}
preload(`${import.meta.env.BASE_URL}art/farmer-wave.webp`, { as: 'image' });
preload(`${import.meta.env.BASE_URL}art/farmer-harvest.webp`, { as: 'image' });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
