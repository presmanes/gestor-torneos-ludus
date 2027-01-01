import { Router } from 'express';
import { nuevoTorneoEsquema } from '../historico/historico.esquemas';
import type { crearServicioHistorico } from '../historico/historico.service';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';
import { validar } from '../validacion';

export function crearRutasTorneo(repo: RepositorioTorneo, historico: ReturnType<typeof crearServicioHistorico>): Router {
  const router = Router();
  router.get('/estado', async (_req, res) => {
    res.json({ hayRondas: (await repo.cargar()).rounds.length > 0 });
  });
  // 201 si crea el registro del histórico; 200 si actualiza el que ya tenía este torneo.
  router.post('/archivar', async (_req, res) => {
    const { creado, resumen } = await historico.archivar();
    res.status(creado ? 201 : 200).json(resumen);
  });
  router.post('/nuevo', async (req, res) => {
    await historico.nuevoTorneo(validar(nuevoTorneoEsquema, req.body ?? {}));
    res.status(204).end();
  });
  return router;
}
