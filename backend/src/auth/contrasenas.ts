import bcrypt from 'bcryptjs';

/** Coste de bcrypt en producción (decidido). Los tests usan 4, el mínimo que admite. */
export const COSTE_POR_DEFECTO = 12;

export const hashear = (contrasena: string, coste: number = COSTE_POR_DEFECTO): Promise<string> => bcrypt.hash(contrasena, coste);

/** `false` (nunca una excepción) si la contraseña no coincide o el hash está mal formado. */
export async function verificar(contrasena: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(contrasena, hash);
  } catch {
    return false;
  }
}
