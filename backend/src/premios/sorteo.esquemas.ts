import { z } from 'zod';

/** Petición de sorteo: si entran o no los jugadores de baja. */
export const sorteoEsquema = z.object({ incluirBajas: z.boolean() });
export type SorteoEntrada = z.output<typeof sorteoEsquema>;
