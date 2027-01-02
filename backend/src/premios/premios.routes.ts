import { Router } from 'express';
import { validar } from '../validacion';
import { premiosEsquema, tipoVotacionEsquema, votosEsquema } from './premios.esquemas';
import type { crearServicioPremios } from './premios.service';

type Servicio = ReturnType<typeof crearServicioPremios>;

export function crearRutasPremios(servicio: Servicio): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await servicio.obtener()); });
  router.put('/', async (req, res) => { res.json(await servicio.guardar(validar(premiosEsquema, req.body))); });
  router.put('/votos/:tipo/:votante', async (req, res) => {
    const tipo = validar(tipoVotacionEsquema, req.params.tipo);
    res.json(await servicio.guardarVotos(tipo, req.params.votante!, validar(votosEsquema, req.body)));
  });
  return router;
}

export function crearRutasFinal(servicio: Servicio): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await servicio.final()); });
  return router;
}

export function crearRutasDiplomas(servicio: Servicio): Router {
  const router = Router();
  router.get('/', async (_req, res) => { res.json(await servicio.diplomas()); });
  return router;
}
