import { COSTE_POR_DEFECTO, hashear } from './contrasenas';
import { normalizarUsuario, type RepositorioOrganizadores } from './organizadores.repositorio';

export const MIN_CONTRASENA = 8;

export type ResultadoCrearOrganizador = { ok: true } | { ok: false; error: string };

/** Crea la cuenta del organizador o cambia su contraseña si ya existe. */
export async function crearOrganizador(
  repo: RepositorioOrganizadores,
  usuario: string,
  contrasena: string,
  coste: number = COSTE_POR_DEFECTO,
): Promise<ResultadoCrearOrganizador> {
  if (!normalizarUsuario(usuario)) return { ok: false, error: 'El usuario es obligatorio.' };
  if (contrasena.length < MIN_CONTRASENA) return { ok: false, error: `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres.` };
  await repo.guardar(usuario, await hashear(contrasena, coste));
  return { ok: true };
}
