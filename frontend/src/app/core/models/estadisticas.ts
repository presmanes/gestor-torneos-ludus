/** Una métrica de las listas de ejército (dados de órdenes, pelotones, blindados…). Misma forma que `GET /torneo/estadisticas`. */
export interface MetricaLista {
  clave: string;
  etiqueta: string;
  /** Jugadores que tienen este dato en su lista. */
  n: number;
  /** Pares `[valor, nº de jugadores]`, por valor creciente. */
  histograma: Array<[number, number]>;
  total: number;
  aliados: number;
  eje: number;
  media: number;
}

export interface Estadisticas {
  jugadores: number;
  bandos: { Aliados: number; Eje: number; 'Sin ejército': number };
  ejercitos: Array<{ nombre: string; n: number; bando: string }>;
  metricas: MetricaLista[];
}

export const SIN_ESTADISTICAS: Readonly<Estadisticas> = {
  jugadores: 0,
  bandos: { Aliados: 0, Eje: 0, 'Sin ejército': 0 },
  ejercitos: [],
  metricas: [],
};
