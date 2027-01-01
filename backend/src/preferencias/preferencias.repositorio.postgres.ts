import type { Pool } from 'pg';
import { PREFERENCIAS_POR_DEFECTO as D, preferenciasPorDefecto, type Preferencias } from './preferencias';
import type { RepositorioPreferencias } from './preferencias.repositorio';

interface Fila {
  nombre: string;
  fecha: string | null;
  ajustes: Partial<Preferencias['puntos']> & { evitarMismoClubEnSiguientes?: boolean };
  clubes_exentos: string[];
  hoja: Partial<Preferencias['hoja']>;
  rondas_previstas: number;
}

/** Los jsonb pueden venir incompletos (filas anteriores a un campo nuevo): se completa con los valores por defecto. */
function desdeFila(f: Fila): Preferencias {
  const a = f.ajustes, h = f.hoja;
  return {
    nombre: f.nombre,
    fecha: f.fecha ?? '',
    puntos: {
      victoria: a.victoria ?? D.puntos.victoria, empate: a.empate ?? D.puntos.empate, derrota: a.derrota ?? D.puntos.derrota,
      secundario: a.secundario ?? D.puntos.secundario, descanso: a.descanso ?? D.puntos.descanso,
    },
    rondasPrevistas: f.rondas_previstas,
    evitarMismoClubEnSiguientes: a.evitarMismoClubEnSiguientes ?? D.evitarMismoClubEnSiguientes,
    clubesExentos: f.clubes_exentos,
    hoja: { fechaLugar: h.fechaLugar ?? '', organizador: h.organizador ?? '', lema: h.lema ?? '', condiciones: h.condiciones ?? [] },
  };
}

/** Valores de las columnas de preferencias de `torneo`, en este orden: nombre, fecha, ajustes, clubes_exentos, hoja, rondas_previstas. */
export function columnasPreferencias(p: Preferencias): [string, string | null, string, string, string, number] {
  const ajustes = { ...p.puntos, evitarMismoClubEnSiguientes: p.evitarMismoClubEnSiguientes };
  return [p.nombre, p.fecha === '' ? null : p.fecha, JSON.stringify(ajustes), JSON.stringify(p.clubesExentos), JSON.stringify(p.hoja), p.rondasPrevistas];
}

/**
 * Preferencias en la fila del torneo activo (comparte fila con `RepositorioTorneo`, que guarda jugadores y rondas). `guardar` crea
 * la fila si aún no existe; `cargar` no crea nada.
 */
export function crearRepositorioPreferenciasPostgres(pool: Pool): RepositorioPreferencias {
  return {
    async cargar(): Promise<Preferencias> {
      const r = await pool.query<Fila>(
        "SELECT nombre, to_char(fecha, 'YYYY-MM-DD') AS fecha, ajustes, clubes_exentos, hoja, rondas_previstas FROM torneo WHERE activo");
      return r.rows[0] ? desdeFila(r.rows[0]) : preferenciasPorDefecto();
    },

    async guardar(p: Preferencias): Promise<void> {
      await pool.query(
        `INSERT INTO torneo (activo, nombre, fecha, ajustes, clubes_exentos, hoja, rondas_previstas) VALUES (true, $1, $2, $3, $4, $5, $6)
         ON CONFLICT (activo) WHERE activo DO UPDATE
           SET nombre = EXCLUDED.nombre, fecha = EXCLUDED.fecha, ajustes = EXCLUDED.ajustes,
               clubes_exentos = EXCLUDED.clubes_exentos, hoja = EXCLUDED.hoja, rondas_previstas = EXCLUDED.rondas_previstas`,
        columnasPreferencias(p),
      );
    },
  };
}
