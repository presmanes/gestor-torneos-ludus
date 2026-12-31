import { NATIONS } from '@gestor-torneos/engine';
import { z } from 'zod';

const EJERCITOS: ReadonlySet<string> = new Set(NATIONS.map(n => n[0]));

/**
 * Valida tipos y longitudes. Las reglas de negocio (nombre obligatorio, duplicado, tope de 16) son del motor.
 * El ejército debe ser `''` o un nombre canónico: el motor convertiría uno desconocido en `''` sin avisar.
 * Sirve para el alta y para la edición (reemplazo completo).
 */
export const altaJugadorEsquema = z.object({
  nombre: z.string().max(100),
  club: z.string().max(100),
  ejercito: z.string().refine(e => e === '' || EJERCITOS.has(e), 'Ejército no reconocido.'),
});

export const bajaEsquema = z.object({ baja: z.boolean() });

/** El CSV llega como texto; el servidor lo analiza. 100 kb (límite del cuerpo) sobran para 16 filas. */
export const importarCsvEsquema = z.object({ texto: z.string() });

export type AltaJugadorEntrada = z.infer<typeof altaJugadorEsquema>;
