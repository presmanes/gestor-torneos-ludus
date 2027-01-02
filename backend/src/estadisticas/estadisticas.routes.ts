import { Router } from 'express';
import type { crearServicioEstadisticas } from './estadisticas.service';

export function crearRutasEstadisticas(servicio: ReturnType<typeof crearServicioEstadisticas>): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await servicio.obtener()); });
  return router;
}
