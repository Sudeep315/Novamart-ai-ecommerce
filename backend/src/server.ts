import { env } from './config/env';
import { bootstrapInfrastructure } from './db/init';
import { createApp } from './app';

async function start() {
  try {
    await bootstrapInfrastructure(false);
    const app = createApp();
    app.listen(env.port, () => {
      console.log(`[Server] NovaMart Backend running at http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

start();
