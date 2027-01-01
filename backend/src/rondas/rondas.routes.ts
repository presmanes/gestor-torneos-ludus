import { Router } from 'express';
import { ErrorApi } from '../errores';
import { validar } from '../validacion';
import { mesaEsquema, sorteoEsquema } from './rondas.esquemas';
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
  router.put('/:n/mesas/:mesa', async (req, res) => {
    // Un número de ronda o de mesa que no es un entero positivo no identifica ningún recurso.
    const entero = (v: string | undefined): number => {
      if (!v || !/^\d+$/.test(v) || Number(v) < 1) throw new ErrorApi(404, 'NO_ENCONTRADO', 'Recurso no encontrado.');
      return Number(v);
    };
    const n = entero(req.params['n']), mesa = entero(req.params['mesa']);
    res.json(await servicio.guardarMesa(n, mesa, validar(mesaEsquema, req.body)));
  });
  router.delete('/ultima', async (_req, res) => {
    await servicio.borrarUltima();
    res.status(204).end();
  });
  return router;
}
