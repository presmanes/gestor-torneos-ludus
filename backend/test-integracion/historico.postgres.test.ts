import { describe, expect, it } from 'vitest';
import { crearRepositorioHistoricoPostgres } from '../src/historico/historico.repositorio.postgres';
import { crearRepositorioPostgres } from '../src/jugadores/jugadores.repositorio.postgres';
import { crearRepositorioPreferenciasPostgres } from '../src/preferencias/preferencias.repositorio.postgres';
import { contratoHistorico, registro } from '../test/contrato/historico.contrato';
import { ejemplo } from '../test/contrato/preferencias.contrato';
import { conEsquemaMigrado } from './ayuda';

contratoHistorico('postgres', fn =>
  conEsquemaMigrado(pool => fn({
    repo: crearRepositorioHistoricoPostgres(pool),
    torneo: crearRepositorioPostgres(pool),
    preferencias: crearRepositorioPreferenciasPostgres(pool),
    reabrir: () => crearRepositorioHistoricoPostgres(pool),
  })));

const jugador = (id: string, name: string) => ({ id, name, club: '', nacion: '', baja: false });

describe('histórico sobre PostgreSQL', () => {
  it('cerrarTorneo es atómico: si falla guardar el registro, el torneo activo y las preferencias no se tocan', () =>
    conEsquemaMigrado(async pool => {
      const torneo = crearRepositorioPostgres(pool), preferencias = crearRepositorioPreferenciasPostgres(pool);
      const estado = { players: [jugador('p1', 'Ana')], nextId: 2, rounds: [{ matches: [] }], histId: 'h9' };
      await torneo.guardar(estado);
      await preferencias.guardar(ejemplo());
      // Una fecha que PostgreSQL no puede convertir hace fallar el INSERT del registro.
      await expect(crearRepositorioHistoricoPostgres(pool).cerrarTorneo(registro('h1', { date: 'no-es-una-fecha' }), { ...ejemplo(), nombre: '' })).rejects.toThrow();
      expect(await torneo.cargar()).toEqual(estado);
      expect(await preferencias.cargar()).toEqual(ejemplo());
      expect(await crearRepositorioHistoricoPostgres(pool).listar()).toEqual([]);
    }));

  it('importar es atómico: si un registro falla, no se guarda ninguno (ni se reemplaza el que existía)', () =>
    conEsquemaMigrado(async pool => {
      const repo = crearRepositorioHistoricoPostgres(pool);
      await repo.guardar(registro('h1', { name: 'Original' }));
      await expect(repo.importar([registro('h1', { name: 'Reemplazo' }), registro('h2', { date: 'no-es-una-fecha' })])).rejects.toThrow();
      expect((await repo.listar()).map(r => [r.id, r.name])).toEqual([['h1', 'Original']]);
    }));

  it('cerrarTorneo reinicia los premios y las votaciones (no se arrastran a los nuevos jugadores p1, p2…)', () =>
    conEsquemaMigrado(async pool => {
      const torneo = crearRepositorioPostgres(pool), preferencias = crearRepositorioPreferenciasPostgres(pool);
      await preferencias.guardar(ejemplo());
      await torneo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Beto')], nextId: 3, rounds: [], premios: { depor: true, scores: { depor: { p1: { p2: 9 } } } } });
      await crearRepositorioHistoricoPostgres(pool).cerrarTorneo(null, { ...ejemplo(), nombre: '' });
      expect(await torneo.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
    }));

  it('solo hay una fila de torneo activo aunque se cierre varias veces', () =>
    conEsquemaMigrado(async pool => {
      const repo = crearRepositorioHistoricoPostgres(pool);
      await crearRepositorioPostgres(pool).guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
      await repo.cerrarTorneo(null, { ...ejemplo(), nombre: '' });
      await repo.cerrarTorneo(null, { ...ejemplo(), nombre: '' });
      expect((await pool.query('SELECT count(*)::int AS n FROM torneo')).rows[0]).toEqual({ n: 1 });
    }));

  it('no deja participantes ni rondas huérfanos al cerrar', () =>
    conEsquemaMigrado(async pool => {
      await crearRepositorioPostgres(pool).guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Berto')], nextId: 3, rounds: [{ matches: [] }] });
      await crearRepositorioHistoricoPostgres(pool).cerrarTorneo(registro('h1'), { ...ejemplo(), nombre: '' });
      const n = async (t: string) => (await pool.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0];
      expect([await n('participante'), await n('ronda')]).toEqual([{ n: 0 }, { n: 0 }]);
    }));
});
