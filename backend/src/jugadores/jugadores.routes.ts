import { Router } from 'express';
import { crearControladorJugadores } from './jugadores.controller';
import type { ServicioJugadores } from './jugadores.service';

export function crearRutasJugadores(servicio: ServicioJugadores): Router {
  const c = crearControladorJugadores(servicio);
  const router = Router();
  router.get('/', c.listar);
  router.post('/', c.alta);
  return router;
}
