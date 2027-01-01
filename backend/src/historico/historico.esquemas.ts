import { z } from 'zod';

const MAX_NOMBRE = 100;

/** Cuerpo opcional: sin él equivale a `{ archivar: false }`. */
export const nuevoTorneoEsquema = z.strictObject({
  archivar: z.boolean().default(false),
  confirmarDescarte: z.boolean().default(false),
});
export type NuevoTorneoEntrada = z.output<typeof nuevoTorneoEsquema>;

/** Reemplazo de los dos campos editables de un registro. */
export const editarRegistroEsquema = z.object({
  nombre: z.string().trim().min(1).max(MAX_NOMBRE),
  fecha: z.union([z.literal(''), z.iso.date()]),
});
export type EditarRegistroEntrada = z.output<typeof editarRegistroEsquema>;

/** `?anio=AAAA` opcional. Presente pero vacío o con otro formato es un error. */
export const consultaAnioEsquema = z.object({ anio: z.string().regex(/^\d{4}$/).optional() });
