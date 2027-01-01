import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ErrorApi } from '../errores';
import type { crearServicioPublico } from './publico.service';

export interface OpcionesLimitePublico { max: number; ventanaMs: number }
/** 120 peticiones por minuto y por IP (valor propuesto, sin dato que lo respalde: ajustar con el uso real). */
export const LIMITE_PUBLICO_POR_DEFECTO: OpcionesLimitePublico = { max: 120, ventanaMs: 60_000 };

export function crearRutasPublico(servicio: ReturnType<typeof crearServicioPublico>, limite: OpcionesLimitePublico): Router {
  const router = Router();
  router.use(rateLimit({
    windowMs: limite.ventanaMs,
    limit: limite.max,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'DEMASIADOS_INTENTOS', 'Demasiadas peticiones. Inténtalo de nuevo en un momento.')),
  }));
  router.get('/torneo', async (_req, res) => {
    // Datos en vivo: que ningún navegador ni proxy los guarde.
    res.set('Cache-Control', 'no-store');
    res.json(await servicio.torneo());
  });
  return router;
}
