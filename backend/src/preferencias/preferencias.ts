/** Preferencias del torneo activo. Los nombres de los puntos corresponden a `Ajustes` del motor (ptsWin, ptsDraw…). */
export interface Preferencias {
  nombre: string;
  /** `YYYY-MM-DD`, o `''` si no hay fecha. */
  fecha: string;
  puntos: { victoria: number; empate: number; derrota: number; secundario: number; descanso: number };
  /** Rondas que se prevé jugar (1–15). Solo informativo: sortear más no se bloquea. */
  rondasPrevistas: number;
  /** `avoidClubLater` del motor: la ronda 1 siempre evita el mismo club. */
  evitarMismoClubEnSiguientes: boolean;
  clubesExentos: string[];
  /** Datos que se imprimen en la hoja de inicio. */
  hoja: { fechaLugar: string; organizador: string; lema: string; condiciones: string[] };
}

/** Valores de un torneo nuevo: reglas del motor (3/1/0, secundario +1, descanso 3) y nada específico de un club. */
export const PREFERENCIAS_POR_DEFECTO: Readonly<Preferencias> = {
  nombre: '',
  fecha: '',
  puntos: { victoria: 3, empate: 1, derrota: 0, secundario: 1, descanso: 3 },
  rondasPrevistas: 3,
  evitarMismoClubEnSiguientes: false,
  clubesExentos: [],
  hoja: { fechaLugar: '', organizador: '', lema: '', condiciones: [] },
};

export const preferenciasPorDefecto = (): Preferencias => structuredClone(PREFERENCIAS_POR_DEFECTO) as Preferencias;
