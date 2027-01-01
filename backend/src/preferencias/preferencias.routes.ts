import { Router } from 'express';
import { validar } from '../validacion';
import { preferenciasEsquema } from './preferencias.esquemas';
import type { RepositorioPreferencias } from './preferencias.repositorio';

export function crearRutasPreferencias(repo: RepositorioPreferencias): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await repo.cargar());
  });
  router.put('/', async (req, res) => {
    const preferencias = validar(preferenciasEsquema, req.body);
    await repo.guardar(preferencias);
    res.json(preferencias);
  });
  return router;
}
