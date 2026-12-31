import express from 'express';
import { manejarErrores, noEncontrado } from './errores';
import { crearRutasJugadores } from './jugadores/jugadores.routes';
import type { RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearServicioJugadores } from './jugadores/jugadores.service';
import { crearRutasTorneo } from './torneo/torneo.routes';

export interface Dependencias {
  repositorio: RepositorioTorneo;
}

export function crearApp({ repositorio }: Dependencias): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();
  api.get('/salud', (_req, res) => { res.json({ estado: 'ok' }); });
  api.use('/jugadores', crearRutasJugadores(crearServicioJugadores(repositorio)));
  api.use('/torneo', crearRutasTorneo(repositorio));
  app.use('/api/v1', api);

  app.use(noEncontrado);
  app.use(manejarErrores);
  return app;
}
