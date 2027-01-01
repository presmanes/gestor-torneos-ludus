import { z } from 'zod';

const id = z.string().min(1).max(50);

/** Emparejamientos fijados a mano: `[idA, idB]`, o `[idA, null]` para fijar un descanso. */
export const sorteoEsquema = z.object({
  fijados: z.array(z.tuple([id, id.nullable()])).max(8).default([]),
  /** Permite sortear aunque la ronda anterior tenga mesas sin resultado. */
  confirmarSinResultados: z.boolean().default(false),
});

export type SorteoEntrada = z.output<typeof sorteoEsquema>;
