/** Resumen de un registro del histórico (zona de organizador). */
export interface ResumenRegistro {
  id: string;
  nombre: string;
  /** `''` si el torneo no tenía fecha. */
  fecha: string;
  anio: string;
  organizador: string;
  guardadoEn: string;
  jugadores: number;
  /** `null` si el torneo tenía menos de 2 jugadores. */
  campeon: string | null;
}

export interface EstadisticasHistorico {
  anios: string[];
  torneos: number;
  participaciones: number;
  jugadores: number;
  partidas: number;
  bando: { aliados: number; eje: number; empates: number; espejo: number };
  ejercitos: Array<{ nombre: string; bando: string; participaciones: number; victorias: number; empates: number; derrotas: number; porcentaje: number }>;
  palmares: Array<{
    nombre: string; torneos: number; victorias: number; empates: number; derrotas: number; puntos: number;
    titulos: number; podios: number; mejorPuesto: number | null; ejercito: string; porcentaje: number;
  }>;
  ultimo: ResumenRegistro | null;
}

/** Solo lo que la pantalla muestra del registro completo (el servidor devuelve más: rondas, plan, premios…). */
export interface DetalleRegistro {
  id: string;
  name: string;
  date: string;
  year: string;
  organizer: string;
  standings: Array<{ rank: number; name: string; club: string; nacion: string; bando: string; baja: boolean; pts: number; w: number; d: number; l: number; diff: number }>;
}

/** Resultado de importar un archivo: cuántos registros traía y cuántos se crearon o reemplazaron. */
export interface ResumenImportacion { leidos: number; nuevos: number; actualizados: number }

export interface ArchivoExportado { nombre: string; contenido: string }

export interface OpcionesNuevoTorneo { archivar: boolean; confirmarDescarte: boolean }
