import connectPgSimple from 'connect-pg-simple';
import session, { type CookieOptions, type Store } from 'express-session';
import type { Pool } from 'pg';

declare module 'express-session' {
  interface SessionData {
    usuario?: string;
  }
}

export const NOMBRE_COOKIE = 'sid';
/** Caducidad fija de la sesión: 8 horas (decidido). */
const OCHO_HORAS_MS = 8 * 60 * 60 * 1000;

/** `Secure` solo en producción (HTTPS); HttpOnly y SameSite=Lax siempre. */
export const opcionesCookie = (segura: boolean): CookieOptions => ({ httpOnly: true, sameSite: 'lax', secure: segura, maxAge: OCHO_HORAS_MS });

/** Sesiones en la tabla `sesion` (migración 002). La tabla no se crea sola: la gestiona el runner de migraciones. */
export function crearAlmacenSesionesPostgres(pool: Pool): Store {
  const PGStore = connectPgSimple(session);
  return new PGStore({ pool, tableName: 'sesion', createTableIfMissing: false });
}
