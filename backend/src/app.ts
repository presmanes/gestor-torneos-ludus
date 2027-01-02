import express from 'express';
import session, { type Store } from 'express-session';
import { crearRutasAuth, LIMITE_LOGIN_POR_DEFECTO, requiereSesion, type OpcionesLimiteLogin } from './auth/auth.routes';
import type { RepositorioOrganizadores } from './auth/organizadores.repositorio';
import { NOMBRE_COOKIE, opcionesCookie } from './auth/sesion';
import { manejarErrores, noEncontrado } from './errores';
import { crearRutasEstadisticas } from './estadisticas/estadisticas.routes';
import { crearServicioEstadisticas } from './estadisticas/estadisticas.service';
import { crearRutasDiplomas, crearRutasFinal, crearRutasPremios } from './premios/premios.routes';
import { crearServicioPremios } from './premios/premios.service';
import { crearRutasSorteo } from './premios/sorteo.routes';
import { crearServicioSorteo } from './premios/sorteo.service';
import { crearRutasPreferencias } from './preferencias/preferencias.routes';
import type { RepositorioPreferencias } from './preferencias/preferencias.repositorio';
import { crearRutasHistorico } from './historico/historico.routes';
import { crearServicioHistorico } from './historico/historico.service';
import type { RepositorioHistorico } from './historico/historico.repositorio';
import { crearRutasJugadores } from './jugadores/jugadores.routes';
import type { RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearServicioJugadores } from './jugadores/jugadores.service';
import { crearRutasClasificacion } from './clasificacion/clasificacion.routes';
import { crearServicioClasificacion } from './clasificacion/clasificacion.service';
import { crearRutasRondas } from './rondas/rondas.routes';
import { crearServicioRondas } from './rondas/rondas.service';
import { crearRutasPublico, LIMITE_PUBLICO_POR_DEFECTO, type OpcionesLimitePublico } from './publico/publico.routes';
import { crearServicioPublico } from './publico/publico.service';
import { servirFrontend } from './frontend-estatico';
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
  historico: RepositorioHistorico;
  autenticacion: Autenticacion;
  /** Generador aleatorio del sorteo de rondas (`Math.random` por defecto; determinista en los tests). */
  rng?: () => number;
  /** Límite de peticiones por IP de la vista pública. */
  limitePublico?: OpcionesLimitePublico;
  /** Reloj del archivado en el histórico (determinista en los tests). */
  ahora?: () => Date;
  /** Proxies de confianza delante de la API (0 = ninguno; ver `proxy.ts`). */
  proxiesDeConfianza?: number;
  /** Carpeta de la aplicación Angular compilada: si se indica, se sirve desde el mismo origen (ver `frontend-estatico.ts`). */
  carpetaFrontend?: string;
}

export function crearApp({ repositorio, preferencias, historico, autenticacion, rng = Math.random, limitePublico = LIMITE_PUBLICO_POR_DEFECTO, ahora = () => new Date(), proxiesDeConfianza = 0, carpetaFrontend }: Dependencias): express.Express {
  const app = express();
  app.disable('x-powered-by');
  if (proxiesDeConfianza > 0) app.set('trust proxy', proxiesDeConfianza);
  // Cuerpos JSON de hasta 100 kB. La importación del histórico lleva su propio límite (mayor) y se lee después de comprobar la sesión.
  const jsonPequeno = express.json({ limit: '100kb' });
  app.use((req, res, next) => (req.path === '/api/v1/historico/importar' ? next() : jsonPequeno(req, res, next)));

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
  api.use('/torneo/preferencias', guard, crearRutasPreferencias(preferencias, repositorio));
  api.use('/torneo/rondas', guard, crearRutasRondas(crearServicioRondas(repositorio, preferencias, rng)));
  api.use('/torneo/clasificacion', guard, crearRutasClasificacion(clasificacion));
  const servicioPremios = crearServicioPremios(repositorio, preferencias, clasificacion);
  api.use('/torneo/premios/sorteo', guard, crearRutasSorteo(crearServicioSorteo(repositorio, rng)));
  api.use('/torneo/premios', guard, crearRutasPremios(servicioPremios));
  api.use('/torneo/final', guard, crearRutasFinal(servicioPremios));
  api.use('/torneo/diplomas', guard, crearRutasDiplomas(servicioPremios));
  api.use('/torneo/estadisticas', guard, crearRutasEstadisticas(crearServicioEstadisticas(repositorio)));
  const servicioHistorico = crearServicioHistorico(repositorio, preferencias, historico, ahora);
  api.use('/torneo', guard, crearRutasTorneo(repositorio, servicioHistorico));
  api.use('/historico', guard, crearRutasHistorico(servicioHistorico));
  app.use('/api/v1', api);
  if (carpetaFrontend) app.use(servirFrontend(carpetaFrontend));

  app.use(noEncontrado);
  app.use(manejarErrores);
  return app;
}
