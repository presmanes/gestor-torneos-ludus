import { existsSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import express, { type RequestHandler } from 'express';

/**
 * Carpeta de la aplicación Angular ya compilada (`ng build`), para servirla desde el mismo origen que la API.
 * - `FRONTEND_DIR` la indica (y debe contener `index.html`).
 * - En producción (`NODE_ENV=production`) se usa `../frontend/dist/frontend/browser` respecto al directorio de trabajo (`backend/`).
 * - En desarrollo no se sirve nada (lo hace `ng serve` con su proxy).
 */
export function carpetaFrontend(): string | undefined {
  const indicada = (process.env['FRONTEND_DIR'] ?? '').trim();
  let carpeta: string;
  if (indicada !== '') carpeta = resolve(indicada);
  else if (process.env['NODE_ENV'] === 'production') carpeta = resolve(process.cwd(), '..', 'frontend', 'dist', 'frontend', 'browser');
  else return undefined;
  if (!existsSync(join(carpeta, 'index.html'))) {
    throw new Error(`No se encontró index.html en «${carpeta}». Indica la carpeta con FRONTEND_DIR o ejecuta «npm run build» en frontend/ antes de arrancar.`);
  }
  return carpeta;
}

/** Los ficheros que genera Angular con hash en el nombre (`main-WFMISRCU.js`) nunca cambian de contenido. */
const CON_HASH = /-[A-Za-z0-9_-]{8}\.(js|css)$/;

/** Ficheros estáticos y `index.html` para las rutas de Angular (`GET` sin extensión fuera de `/api`). */
export function servirFrontend(carpeta: string): RequestHandler[] {
  const estaticos = express.static(carpeta, {
    dotfiles: 'ignore',
    cacheControl: false,
    setHeaders: (res, ruta) => {
      res.setHeader('Cache-Control', CON_HASH.test(basename(ruta)) ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
  // Un error del cliente al servir (ruta con `..`, etc.) no es un fallo del servidor: sigue la cadena y acaba en 404.
  const conErroresDeCliente: RequestHandler = (req, res, next) =>
    estaticos(req, res, err => {
      const estado = typeof err === 'object' && err !== null ? (err as { status?: number }).status : undefined;
      if (err && (estado === undefined || estado >= 500)) next(err); else next();
    });
  const rutasDeAngular: RequestHandler = (req, res, next) => {
    if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/') || extname(req.path) !== '') { next(); return; }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(carpeta, 'index.html'));
  };
  return [conErroresDeCliente, rutasDeAngular];
}
