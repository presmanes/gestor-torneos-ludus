import express from 'express';
import session, { type Store } from 'express-session';
import { crearRutasAuth, LIMITE_LOGIN_POR_DEFECTO, requiereSesion, type OpcionesLimiteLogin } from './auth/auth.routes';
import type { RepositorioOrganizadores } from './auth/organizadores.repositorio';
import { NOMBRE_COOKIE, opcionesCookie } from './auth/sesion';
import { manejarErrores, noEncontrado } from './errores';
import { crearRutasPreferencias } from './preferencias/preferencias.routes';
import type { RepositorioPreferencias } from './preferencias/preferencias.repositorio';
import { crearRutasJugadores } from './jugadores/jugadores.routes';
import type { RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearServicioJugadores } from './jugadores/jugadores.service';
import { crearRutasClasificacion } from './clasificacion/clasificacion.routes';
import { crearServicioClasificacion } from './clasificacion/clasificacion.service';
import { crearRutasRondas } from './rondas/rondas.routes';
import { crearServicioRondas } from './rondas/rondas.service';
import { crearRutasPublico, LIMITE_PUBLICO_POR_DEFECTO, type OpcionesLimitePublico } from './publico/publico.routes';
import { crearServicioPublico } from './publico/publico.service';
import { crearRutasTorneo } from './torneo/torneo.routes';

export interface Autenticacion {
  organizadores: RepositorioOrganizadores;
  almacenSesiones: Store;
  secreto: string;
  /** Cookie `Secure` (solo HTTPS): true en producción. */
  cookieSegura: boolean;
  limiteLogin?: OpcionesLimiteLogin;
}

export interface Dependencias {
  repositorio: RepositorioTorneo;
  preferencias: RepositorioPreferencias;
  autenticacion: Autenticacion;
  /** Generador aleatorio del sorteo de rondas (`Math.random` por defecto; determinista en los tests). */
  rng?: () => number;
  /** Límite de peticiones por IP de la vista pública. */
  limitePublico?: OpcionesLimitePublico;
}

export function crearApp({ repositorio, preferencias, autenticacion, rng = Math.random, limitePublico = LIMITE_PUBLICO_POR_DEFECTO }: Dependencias): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();
  api.use(session({
    name: NOMBRE_COOKIE,
    secret: autenticacion.secreto,
    store: autenticacion.almacenSesiones,
    resave: false,
    saveUninitialized: false,
    cookie: opcionesCookie(autenticacion.cookieSegura),
  }));

  api.get('/salud', (_req, res) => { res.json({ estado: 'ok' }); });
  api.use('/auth', crearRutasAuth(autenticacion.organizadores, autenticacion.limiteLogin ?? LIMITE_LOGIN_POR_DEFECTO));

  // Zona pública: sin sesión, solo lectura y con límite de peticiones. Lo que publica está fijado en `publico.service.ts`.
  const clasificacion = crearServicioClasificacion(repositorio, preferencias);
  api.use('/publico', crearRutasPublico(crearServicioPublico(repositorio, preferencias, clasificacion), limitePublico));

  // Zona de organizador: exige sesión.
  const guard = requiereSesion(autenticacion.organizadores);
  api.use('/jugadores', guard, crearRutasJugadores(crearServicioJugadores(repositorio)));
  api.use('/torneo/preferencias', guard, crearRutasPreferencias(preferencias));
  api.use('/torneo/rondas', guard, crearRutasRondas(crearServicioRondas(repositorio, preferencias, rng)));
  api.use('/torneo/clasificacion', guard, crearRutasClasificacion(clasificacion));
  api.use('/torneo', guard, crearRutasTorneo(repositorio));
  app.use('/api/v1', api);

  app.use(noEncontrado);
  app.use(manejarErrores);
  return app;
}
