import { Router } from 'express';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';

export function crearRutasTorneo(repo: RepositorioTorneo): Router {
  const router = Router();
  router.get('/estado', async (_req, res) => {
    res.json({ hayRondas: (await repo.cargar()).rounds.length > 0 });
  });
  return router;
}
