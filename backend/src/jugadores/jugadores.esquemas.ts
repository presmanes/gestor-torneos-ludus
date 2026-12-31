import { NATIONS } from '@gestor-torneos/engine';
import { z } from 'zod';

const EJERCITOS: ReadonlySet<string> = new Set(NATIONS.map(n => n[0]));

/**
 * Valida tipos y longitudes. Las reglas de negocio (nombre obligatorio, duplicado, tope de 16) son del motor.
 * El ejército debe ser `''` o un nombre canónico: `addPlayer` convertiría uno desconocido en `''` sin avisar.
 */
export const altaJugadorEsquema = z.object({
  nombre: z.string().max(100),
  club: z.string().max(100),
  ejercito: z.string().refine(e => e === '' || EJERCITOS.has(e), 'Ejército no reconocido.'),
});

export type AltaJugadorEntrada = z.infer<typeof altaJugadorEsquema>;
