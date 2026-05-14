import { createApp } from './src/app.js';
import { PORT } from './src/config/env.js';
import { initializeDatabase } from './src/db/index.js';

const app = createApp();

initializeDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`EaziPay server running on http://localhost:${PORT}`);
  });
});
