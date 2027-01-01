import { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ErrorApi } from '../errores';
import { hashear, verificar } from './contrasenas';
import type { RepositorioOrganizadores } from './organizadores.repositorio';
import { normalizarUsuario } from './organizadores.repositorio';
import { NOMBRE_COOKIE } from './sesion';

export interface OpcionesLimiteLogin {
  max: number;
  ventanaMs: number;
}
/** 10 intentos fallidos por IP cada 15 minutos (decidido). */
export const LIMITE_LOGIN_POR_DEFECTO: OpcionesLimiteLogin = { max: 10, ventanaMs: 15 * 60 * 1000 };

const loginEsquema = z.object({ usuario: z.string().max(100), contrasena: z.string().max(200) });

const promesa = <T>(fn: (cb: (err?: unknown) => void) => T): Promise<void> =>
  new Promise((resolve, reject) => { fn(err => (err ? reject(err) : resolve())); });

/** Hash de relleno para que verificar tarde lo mismo exista o no el usuario (no revela qué cuentas hay). */
let relleno: Promise<string> | undefined;
const hashDeRelleno = (): Promise<string> => (relleno ??= hashear('relleno-sin-cuenta'));

/** La sesión vale si tiene usuario Y esa cuenta sigue existiendo; si no, se destruye. */
async function usuarioDeSesion(req: Request, organizadores: RepositorioOrganizadores): Promise<string | undefined> {
  const usuario = req.session.usuario;
  if (!usuario) return undefined;
  if (await organizadores.buscar(usuario)) return usuario;
  await promesa(cb => req.session.destroy(cb));
  return undefined;
}

/** Protege un router: sin sesión válida, 401 NO_AUTENTICADO. */
export const requiereSesion = (organizadores: RepositorioOrganizadores): RequestHandler => async (req, _res, next) => {
  if (await usuarioDeSesion(req, organizadores)) next();
  else next(new ErrorApi(401, 'NO_AUTENTICADO', 'Hace falta iniciar sesión.'));
};

export function crearRutasAuth(organizadores: RepositorioOrganizadores, limite: OpcionesLimiteLogin): Router {
  const router = Router();

  const limitador = rateLimit({
    windowMs: limite.ventanaMs,
    limit: limite.max,
    skipSuccessfulRequests: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos. Inténtalo de nuevo más tarde.')),
  });

  router.post('/login', limitador, async (req, res) => {
    const entrada = loginEsquema.safeParse(req.body);
    if (!entrada.success) {
      throw new ErrorApi(400, 'VALIDACION', 'Datos no válidos.', entrada.error.issues.map(i => ({ campo: i.path.join('.'), mensaje: i.message })));
    }
    const cuenta = await organizadores.buscar(entrada.data.usuario);
    const correcto = await verificar(entrada.data.contrasena, cuenta?.hash ?? (await hashDeRelleno()));
    if (!cuenta || !correcto) throw new ErrorApi(401, 'CREDENCIALES', 'Usuario o contraseña incorrectos.');
    // Sesión nueva tras autenticarse: evita la fijación de sesión.
    await promesa(cb => req.session.regenerate(cb));
    req.session.usuario = normalizarUsuario(cuenta.usuario);
    await promesa(cb => req.session.save(cb));
    res.json({ usuario: cuenta.usuario });
  });

  router.post('/logout', async (req, res) => {
    await promesa(cb => req.session.destroy(cb));
    res.clearCookie(NOMBRE_COOKIE);
    res.status(204).end();
  });

  router.get('/sesion', async (req, res) => {
    const usuario = await usuarioDeSesion(req, organizadores);
    if (!usuario) throw new ErrorApi(401, 'NO_AUTENTICADO', 'Hace falta iniciar sesión.');
    res.json({ usuario });
  });

  return router;
}
