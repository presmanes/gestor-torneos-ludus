import { Router } from 'express';
import { validar } from '../validacion';
import { sorteoEsquema } from './sorteo.esquemas';
import type { crearServicioSorteo } from './sorteo.service';

export function crearRutasSorteo(servicio: ReturnType<typeof crearServicioSorteo>): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await servicio.obtener()); });
  router.post('/', async (req, res) => { res.json(await servicio.sortear(validar(sorteoEsquema, req.body))); });
  return router;
}
