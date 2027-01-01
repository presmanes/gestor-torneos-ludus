import { Router } from 'express';
import type { crearServicioClasificacion } from './clasificacion.service';

export function crearRutasClasificacion(servicio: ReturnType<typeof crearServicioClasificacion>): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await servicio.calcular());
  });
  return router;
}
