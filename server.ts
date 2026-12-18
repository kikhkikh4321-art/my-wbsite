import 'dotenv/config';
import path from 'node:path';
import { createApiAppAsync } from './server/app.ts';
import { attachProductionStaticRoutes } from './server/staticHandler.ts';

async function startServer() {
  const { app, store } = await createApiAppAsync();
  const isProduction = process.env.NODE_ENV === 'production';
  const port = isProduction ? Number(process.env.PORT) || 3000 : 3000;
  let viteDevServer: { close: () => Promise<void> } | null = null;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteDevServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    attachProductionStaticRoutes(app, distDir, store);
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        service: 'mizanutra-api',
        event: 'server_started',
        port,
        storage: store.driver,
        env: isProduction ? 'production' : 'development',
      })
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        service: 'mizanutra-api',
        event: 'shutdown_started',
        signal,
      })
    );

    const forceTimer = setTimeout(() => {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          service: 'mizanutra-api',
          event: 'shutdown_timeout',
        })
      );
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    try {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      if (viteDevServer) {
        await viteDevServer.close().catch(() => {});
      }
      await store.close();
      clearTimeout(forceTimer);
      process.exit(0);
    } catch (err) {
      clearTimeout(forceTimer);
      console.error('Graceful shutdown failed:', err);
      process.exit(1);
    }
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start MIZANUTRA server:', err);
  process.exit(1);
});
