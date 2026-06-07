import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const platformRoot = path.resolve(__dirname, '..');

const MIME: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function platformStaticPlugin(): Plugin {
  const serve = (reqUrl: string | undefined, res: import('http').ServerResponse, next: () => void) => {
    if (!reqUrl) return next();
    const url = reqUrl.split('?')[0]!;
    let rel: string | null = null;
    if (url.startsWith('/assets/')) rel = path.join('assets', url.slice('/assets/'.length));
    else if (url.startsWith('/font/')) rel = path.join('font', url.slice('/font/'.length));
    if (!rel) return next();

    const filePath = path.join(platformRoot, rel);
    if (!filePath.startsWith(platformRoot)) return next();

    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) return next();
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    });
  };

  return {
    name: 'platform-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => serve(req.url, res, next));
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => serve(req.url, res, next));
    },
  };
}

export default defineConfig({
  plugins: [react(), platformStaticPlugin()],
  server: {
    host: true,
    port: 5173,
    fs: { allow: [platformRoot] },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
