import session from 'express-session';
import { crearApp, type Dependencias } from '../src/app';
import { crearOrganizador } from '../src/auth/crear-organizador';
import { crearRepositorioOrganizadoresMemoria, type RepositorioOrganizadores } from '../src/auth/organizadores.repositorio';
import { crearRepositorioHistoricoMemoria, type RepositorioHistorico } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria, type RepositorioTorneo } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria, type RepositorioPreferencias } from '../src/preferencias/preferencias.repositorio';
import request from 'supertest';

/** Credenciales sintéticas de los tests. */
export const USUARIO = 'organizador';
export const CONTRASENA = 'clave-de-prueba';
/** bcrypt admite 4 como coste mínimo: los tests no deben tardar en hashear. */
export const COSTE_TEST = 4;

export interface OpcionesApp {
  repositorio?: RepositorioTorneo;
  preferencias?: RepositorioPreferencias;
  historico?: RepositorioHistorico;
  /** Reloj del archivado (determinista en los tests). */
  ahora?: () => Date;
  organizadores?: RepositorioOrganizadores;
  limiteLogin?: { max: number; ventanaMs: number };
  limitePublico?: { max: number; ventanaMs: number };
  /** Generador aleatorio del sorteo de rondas (determinista en los tests). */
  rng?: () => number;
}

/** App completa con organizador de prueba dado de alta y sesiones en memoria. */
export async function crearAppDePrueba(opciones: OpcionesApp = {}) {
  const organizadores = opciones.organizadores ?? crearRepositorioOrganizadoresMemoria();
  await crearOrganizador(organizadores, USUARIO, CONTRASENA, COSTE_TEST);
  const repositorio = opciones.repositorio ?? crearRepositorioMemoria();
  const preferencias = opciones.preferencias ?? crearRepositorioPreferenciasMemoria();
  const dependencias: Dependencias = {
    repositorio,
    preferencias,
    historico: opciones.historico ?? crearRepositorioHistoricoMemoria(repositorio, preferencias),
    ...(opciones.ahora && { ahora: opciones.ahora }),
    ...(opciones.rng && { rng: opciones.rng }),
    autenticacion: {
      organizadores,
      almacenSesiones: new session.MemoryStore(),
      secreto: 'secreto-solo-para-tests',
      cookieSegura: false,
      ...(opciones.limiteLogin && { limiteLogin: opciones.limiteLogin }),
    },
    ...(opciones.limitePublico && { limitePublico: opciones.limitePublico }),
  };
  return crearApp(dependencias);
}

/** Cliente que conserva la cookie y ya ha iniciado sesión. */
export async function agenteAutenticado(opciones: OpcionesApp = {}) {
  const app = await crearAppDePrueba(opciones);
  const agente = request.agent(app);
  const r = await agente.post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
  if (r.status !== 200) throw new Error(`No se pudo iniciar sesión en el test: ${r.status}`);
  return agente;
}
