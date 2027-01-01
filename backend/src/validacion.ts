import type { ZodType } from 'zod';
import { ErrorApi } from './errores';

/** Valida una entrada con un esquema Zod; si falla, lanza un 400 VALIDACION con el detalle por campo. */
export function validar<T>(esquema: ZodType<T>, entrada: unknown): T {
  const r = esquema.safeParse(entrada);
  if (!r.success) {
    throw new ErrorApi(400, 'VALIDACION', 'Datos no válidos.', r.error.issues.map(i => ({ campo: i.path.join('.'), mensaje: i.message })));
  }
  return r.data;
}
