import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { getEnv } from './server/env.ts';
import { createApp } from './server/app.ts';
import { initSocketIO } from './server/socket.ts';
import { disconnectPrisma } from './server/prisma.ts';
import { errorHandler } from './server/errors.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const env = getEnv();
  const isProduction = env.NODE_ENV === 'production';

  const app = createApp();
  const httpServer = http.createServer(app);

  // Initialize authenticated Socket.IO WebSocket gateway
  initSocketIO(httpServer);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Final fallback error handler after static/Vite middleware
  app.use(errorHandler);

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Planify server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    httpServer.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
