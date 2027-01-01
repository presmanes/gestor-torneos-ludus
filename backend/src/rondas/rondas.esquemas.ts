import { z } from 'zod';

const id = z.string().min(1).max(50);

/** Emparejamientos fijados a mano: `[idA, idB]`, o `[idA, null]` para fijar un descanso. */
export const sorteoEsquema = z.object({
  fijados: z.array(z.tuple([id, id.nullable()])).max(8).default([]),
  /** Permite sortear aunque la ronda anterior tenga mesas sin resultado. */
  confirmarSinResultados: z.boolean().default(false),
});

export type SorteoEntrada = z.output<typeof sorteoEsquema>;

const MAX_DADOS = 99;
const dados = z.number().int().min(0).max(MAX_DADOS).nullable();

/**
 * Resultado de una mesa: reemplazo completo. `dados` a `null` = sin introducir. El abandono queda fuera de esta fase
 * (reglas abiertas, `docs/arquitectura.md` §9 #3).
 */
export const mesaEsquema = z.object({
  resultado: z.enum(['', 'A', 'B', 'E']),
  dados: z.object({ a: dados, b: dados }),
  secundario: z.object({ a: z.boolean(), b: z.boolean() }),
});

export type MesaEntrada = z.output<typeof mesaEsquema>;
