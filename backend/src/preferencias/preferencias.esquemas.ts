import { z } from 'zod';

const MAX_TEXTO = 100;
const MAX_ELEMENTOS = 20;
const MAX_PUNTOS = 20;
export const MAX_RONDAS = 15;

const texto = z.string().trim().max(MAX_TEXTO);
/** Lista de textos: se recorta cada uno y se descartan los vacíos (el límite de longitud se comprueba antes de recortar). */
const lista = z.array(z.string().max(MAX_TEXTO)).max(MAX_ELEMENTOS).transform(a => a.map(s => s.trim()).filter(Boolean));
const puntos = z.number().int().min(0).max(MAX_PUNTOS);

/** Reemplazo completo: todas las secciones son obligatorias. Los textos se recortan. */
export const preferenciasEsquema = z.object({
  nombre: texto,
  fecha: z.union([z.literal(''), z.iso.date()]),
  puntos: z.object({ victoria: puntos, empate: puntos, derrota: puntos, secundario: puntos, descanso: puntos }),
  rondasPrevistas: z.number().int().min(1).max(MAX_RONDAS),
  evitarMismoClubEnSiguientes: z.boolean(),
  clubesExentos: lista,
  hoja: z.object({ fechaLugar: texto, organizador: texto, lema: texto, condiciones: lista }),
});
