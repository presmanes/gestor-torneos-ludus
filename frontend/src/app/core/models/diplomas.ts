/** Un diploma a imprimir: un premio y su ganador (un diploma por ganador si hay empate). */
export interface Diploma {
  /** Tipo de diploma (`p1`, `eje`, `tan`…): decide el texto del motivo. */
  id: string;
  titulo: string;
  nombre: string;
  jugadorId: string;
}

export interface PlanDiplomas {
  diplomas: Diploma[];
  /** Premios activos que aún no tienen ganador (no generan diploma). */
  sinGanador: string[];
}

export const SIN_DIPLOMAS: PlanDiplomas = { diplomas: [], sinGanador: [] };
