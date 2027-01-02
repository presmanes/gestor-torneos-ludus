import { _norm, type Jugador, type PremiosEntrada, type Ronda } from '@gestor-torneos/engine';
import type { Pool } from 'pg';
import type { RepositorioTorneo, SorteoPremios, TorneoActivo } from './jugadores.repositorio';

interface FilaParticipante {
  id: string;
  nombre: string;
  club: string;
  nacion: string;
  baja: boolean;
  lista: Record<string, number | string | null> | null;
}

/**
 * Repositorio PostgreSQL del torneo activo. `guardar` reemplaza todo el estado en una transacción, sin bloqueo
 * optimista: con un organizador y ≤16 jugadores se asume que no hay escrituras solapadas (decidido en la U3).
 */
export function crearRepositorioPostgres(pool: Pool): RepositorioTorneo {
  return {
    async cargar(): Promise<TorneoActivo> {
      const t = await pool.query<{ id: string; next_id: number; historico_id: string | null; premios: PremiosEntrada; sorteo_premios: Partial<SorteoPremios> }>('SELECT id, next_id, historico_id, premios, sorteo_premios FROM torneo WHERE activo');
      const torneo = t.rows[0];
      if (!torneo) return { players: [], nextId: 1, rounds: [] };
      const [participantes, rondas] = await Promise.all([
        pool.query<FilaParticipante>('SELECT id, nombre, club, nacion, baja, lista FROM participante WHERE torneo_id = $1 ORDER BY orden', [torneo.id]),
        pool.query<{ datos: Ronda }>('SELECT datos FROM ronda WHERE torneo_id = $1 ORDER BY numero', [torneo.id]),
      ]);
      return {
        players: participantes.rows.map((p): Jugador => ({
          id: p.id, name: p.nombre, club: p.club, nacion: p.nacion, baja: p.baja,
          ...(p.lista !== null && { lista: p.lista }),
        })),
        nextId: torneo.next_id,
        rounds: rondas.rows.map(r => r.datos),
        ...(torneo.historico_id !== null && { histId: torneo.historico_id }),
        ...(Object.keys(torneo.premios).length > 0 && { premios: torneo.premios }),
        ...(torneo.sorteo_premios.orden !== undefined && { sorteo: torneo.sorteo_premios as SorteoPremios }),
      };
    },

    async guardar(estado: TorneoActivo): Promise<void> {
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
        const existente = await cliente.query<{ id: string }>('SELECT id FROM torneo WHERE activo FOR UPDATE');
        let torneoId: string;
        if (existente.rows[0]) {
          torneoId = existente.rows[0].id;
          await cliente.query('UPDATE torneo SET next_id = $2, historico_id = $3, premios = $4, sorteo_premios = $5 WHERE id = $1', [torneoId, estado.nextId, estado.histId ?? null, JSON.stringify(estado.premios ?? {}), JSON.stringify(estado.sorteo ?? {})]);
          await cliente.query('DELETE FROM participante WHERE torneo_id = $1', [torneoId]);
          await cliente.query('DELETE FROM ronda WHERE torneo_id = $1', [torneoId]);
        } else {
          torneoId = (await cliente.query<{ id: string }>('INSERT INTO torneo (activo, next_id, historico_id, premios, sorteo_premios) VALUES (true, $1, $2, $3, $4) RETURNING id', [estado.nextId, estado.histId ?? null, JSON.stringify(estado.premios ?? {}), JSON.stringify(estado.sorteo ?? {})])).rows[0]!.id;
        }
        for (const [i, p] of estado.players.entries()) {
          await cliente.query(
            'INSERT INTO participante (torneo_id, id, orden, nombre, nombre_norm, club, nacion, baja, lista) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
            [torneoId, p.id, i, p.name, _norm(p.name), p.club, p.nacion, p.baja, p.lista === undefined ? null : JSON.stringify(p.lista)],
          );
        }
        for (const [i, r] of estado.rounds.entries()) {
          await cliente.query('INSERT INTO ronda (torneo_id, numero, datos) VALUES ($1, $2, $3)', [torneoId, i + 1, JSON.stringify(r)]);
        }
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
