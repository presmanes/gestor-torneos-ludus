/** Fila de la clasificación del torneo activo (zona de organizador). Ya viene ordenada por el servidor. */
export interface FilaClasificacion {
  posicion: number;
  jugador: { id: string; nombre: string; club: string; ejercito: string; bando: 'Aliados' | 'Eje' | '' };
  baja: boolean;
  puntos: number;
  victorias: number;
  empates: number;
  derrotas: number;
  descansos: number;
  dados: { favor: number; contra: number; diferencia: number };
  secundario: number;
  /** Sin redondear. */
  coef: number;
}
