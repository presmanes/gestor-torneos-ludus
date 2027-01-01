import { Router } from 'express';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';
import { validar } from '../validacion';
import { preferenciasEsquema } from './preferencias.esquemas';
import type { RepositorioPreferencias } from './preferencias.repositorio';

export function crearRutasPreferencias(repo: RepositorioPreferencias, torneo: RepositorioTorneo): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await repo.cargar());
  });
  router.put('/', async (req, res) => {
    const preferencias = validar(preferenciasEsquema, req.body);
    const generadas = (await torneo.cargar()).rounds.length;
    if (preferencias.rondasPrevistas < generadas) {
      throw new ErrorApi(409, 'REGLA_NEGOCIO', `Ya hay ${generadas} rondas generadas: el número de rondas previstas no puede ser menor.`);
    }
    await repo.guardar(preferencias);
    res.json(preferencias);
  });
  return router;
}
