/** Preferencias del torneo activo (zona de organizador). Misma forma que la API `/api/v1/torneo/preferencias`. */
export interface Preferencias {
  nombre: string;
  /** `YYYY-MM-DD`, o `''` si no hay fecha. */
  fecha: string;
  puntos: { victoria: number; empate: number; derrota: number; secundario: number; descanso: number };
  /** Rondas que se prevé jugar (1–15). Solo informativo. */
  rondasPrevistas: number;
  evitarMismoClubEnSiguientes: boolean;
  clubesExentos: string[];
  hoja: { fechaLugar: string; organizador: string; lema: string; condiciones: string[] };
}

/** Límites que valida también el servidor (se repiten aquí para avisar antes de enviar). */
export const LIMITES_PREFERENCIAS = { puntosMax: 20, textoMax: 100, elementosMax: 20, rondasMin: 1, rondasMax: 15 } as const;

export const PREFERENCIAS_POR_DEFECTO: Readonly<Preferencias> = {
  nombre: '',
  fecha: '',
  puntos: { victoria: 3, empate: 1, derrota: 0, secundario: 1, descanso: 3 },
  rondasPrevistas: 3,
  evitarMismoClubEnSiguientes: false,
  clubesExentos: [],
  hoja: { fechaLugar: '', organizador: '', lema: '', condiciones: [] },
};
