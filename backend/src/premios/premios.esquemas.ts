import { z } from 'zod';

const MAX_TEXTO = 100;
const MAX_JUGADORES = 16;
const id = z.string().max(50);

/** Reemplazo completo de la configuración (no incluye las votaciones, que tienen su propia ruta). */
export const premiosEsquema = z.object({
  oficiales: z.boolean(),
  blindados: z.boolean(),
  fubar: z.boolean(),
  bandos: z.boolean(),
  cuchara: z.boolean(),
  deportividad: z.boolean(),
  pintura: z.object({
    activo: z.boolean(),
    elegidaPorOrganizador: z.boolean(),
    /** Id del jugador elegido, o `''`. */
    ganador: id,
    /** Jugadores que no participan en el concurso (no reciben votos). */
    excluidos: z.array(id).max(MAX_JUGADORES),
  }),
  mejorDelClub: z.object({ activo: z.boolean(), club: z.string().trim().max(MAX_TEXTO), elegido: id }),
});

export type PremiosEntrada = z.output<typeof premiosEsquema>;

export const tipoVotacionEsquema = z.enum(['deportividad', 'pintura']);
export type TipoVotacion = z.output<typeof tipoVotacionEsquema>;

/** Notas de un votante a los demás: candidato → nota 0–10; `null` quita la nota. */
export const votosEsquema = z.object({
  notas: z.record(id.min(1), z.number().min(0).max(10).nullable()).refine(n => Object.keys(n).length <= MAX_JUGADORES, 'Demasiadas notas.'),
});
export type VotosEntrada = z.output<typeof votosEsquema>;
