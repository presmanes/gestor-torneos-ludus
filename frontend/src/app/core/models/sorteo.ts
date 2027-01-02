/** Un puesto del orden de elección de premios (el nº 1 elige primero). */
export interface PuestoSorteo {
  posicion: number;
  id: string;
  nombre: string;
  baja: boolean;
}

/** Sorteo del orden de elección de premios del torneo activo. */
export interface Sorteo {
  /** Vacío si no se ha sorteado. */
  orden: PuestoSorteo[];
  /** Si el último sorteo incluyó a los jugadores de baja. */
  incluirBajas: boolean;
  /** La lista de jugadores ha cambiado desde el sorteo: conviene repetirlo. */
  desactualizado: boolean;
}

export const SIN_SORTEO: Sorteo = { orden: [], incluirBajas: true, desactualizado: false };
