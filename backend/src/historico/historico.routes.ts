import { Router } from 'express';
import { validar } from '../validacion';
import { consultaAnioEsquema, editarRegistroEsquema } from './historico.esquemas';
import type { crearServicioHistorico } from './historico.service';

export function crearRutasHistorico(servicio: ReturnType<typeof crearServicioHistorico>): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json(await servicio.listar(validar(consultaAnioEsquema, req.query).anio));
  });
  // Antes que `/:id`: «estadisticas» no es un id.
  router.get('/estadisticas', async (req, res) => {
    res.json(await servicio.estadisticas(validar(consultaAnioEsquema, req.query).anio));
  });
  router.get('/:id', async (req, res) => {
    res.json(await servicio.obtener(req.params['id']!));
  });
  router.put('/:id', async (req, res) => {
    res.json(await servicio.editar(req.params['id']!, validar(editarRegistroEsquema, req.body)));
  });
  router.delete('/:id', async (req, res) => {
    await servicio.borrar(req.params['id']!);
    res.status(204).end();
  });
  return router;
}
