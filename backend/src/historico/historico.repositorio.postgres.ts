import type { RegistroHistorico } from '@gestor-torneos/engine';
import type { Pool } from 'pg';
import { columnasPreferencias } from '../preferencias/preferencias.repositorio.postgres';
import type { RepositorioHistorico } from './historico.repositorio';

const UPSERT = `INSERT INTO historico (id, nombre, fecha, anio, organizador, guardado_en, datos) VALUES ($1, $2, $3, $4, $5, $6, $7)
  ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, fecha = EXCLUDED.fecha, anio = EXCLUDED.anio,
    organizador = EXCLUDED.organizador, guardado_en = EXCLUDED.guardado_en, datos = EXCLUDED.datos`;

const valores = (r: RegistroHistorico): unknown[] => [r.id, r.name, r.date === '' ? null : r.date, r.year, r.organizer, r.savedAt, JSON.stringify(r)];

/** Las columnas sirven para listar y filtrar; el registro íntegro está en `datos`. */
export function crearRepositorioHistoricoPostgres(pool: Pool): RepositorioHistorico {
  return {
    async listar() {
      const r = await pool.query<{ datos: RegistroHistorico }>('SELECT datos FROM historico ORDER BY guardado_en, id COLLATE "C"');
      return r.rows.map(f => f.datos);
    },

    async obtener(id) {
      return (await pool.query<{ datos: RegistroHistorico }>('SELECT datos FROM historico WHERE id = $1', [id])).rows[0]?.datos;
    },

    async guardar(registro) {
      await pool.query(UPSERT, valores(registro));
    },

    async importar(lote) {
      const distintos = [...new Map(lote.map(r => [r.id, r])).values()];
      if (!distintos.length) return { nuevos: 0, actualizados: 0 };
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
        const existentes = await cliente.query<{ id: string }>('SELECT id FROM historico WHERE id = ANY($1::text[])', [distintos.map(r => r.id)]);
        for (const r of distintos) await cliente.query(UPSERT, valores(r));
        await cliente.query('COMMIT');
        return { nuevos: distintos.length - existentes.rows.length, actualizados: existentes.rows.length };
      } catch (e) {
        await cliente.query('ROLLBACK');
        throw e;
      } finally {
        cliente.release();
      }
    },

    async borrar(id) {
      return ((await pool.query('DELETE FROM historico WHERE id = $1', [id])).rowCount ?? 0) > 0;
    },

    async cerrarTorneo(registro, preferencias) {
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
        if (registro) await cliente.query(UPSERT, valores(registro));
        const activo = await cliente.query<{ id: string }>(
          `INSERT INTO torneo (activo, nombre, fecha, ajustes, clubes_exentos, hoja, rondas_previstas, next_id, historico_id) VALUES (true, $1, $2, $3, $4, $5, $6, 1, NULL)
           ON CONFLICT (activo) WHERE activo DO UPDATE
             SET nombre = EXCLUDED.nombre, fecha = EXCLUDED.fecha, ajustes = EXCLUDED.ajustes, clubes_exentos = EXCLUDED.clubes_exentos,
                 hoja = EXCLUDED.hoja, rondas_previstas = EXCLUDED.rondas_previstas, next_id = 1, historico_id = NULL, premios = '{}', sorteo_premios = '{}'
           RETURNING id`,
          columnasPreferencias(preferencias),
        );
        const torneoId = activo.rows[0]!.id;
        await cliente.query('DELETE FROM participante WHERE torneo_id = $1', [torneoId]);
        await cliente.query('DELETE FROM ronda WHERE torneo_id = $1', [torneoId]);
        await cliente.query('COMMIT');
      } catch (e) {
        await cliente.query('ROLLBACK');
        throw e;
      } finally {
        cliente.release();
      }
    },
  };
}
