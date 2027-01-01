import { Router } from 'express';
import { validar } from '../validacion';
import { sorteoEsquema } from './rondas.esquemas';
import type { crearServicioRondas } from './rondas.service';

export function crearRutasRondas(servicio: ReturnType<typeof crearServicioRondas>): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await servicio.listar());
  });
  router.post('/', async (req, res) => {
    const entrada = validar(sorteoEsquema, req.body ?? {});
    res.status(201).json(await servicio.sortear(entrada));
  });
  router.post('/ultima/resorteo', async (_req, res) => {
    res.json(await servicio.resortearUltima());
  });
  router.delete('/ultima', async (_req, res) => {
    await servicio.borrarUltima();
    res.status(204).end();
  });
  return router;
}
