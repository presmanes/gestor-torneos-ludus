import type { RegistroHistorico } from '@gestor-torneos/engine';
import { describe, expect, it } from 'vitest';
import type { RepositorioTorneo } from '../../src/jugadores/jugadores.repositorio';
import type { RepositorioHistorico } from '../../src/historico/historico.repositorio';
import { PREFERENCIAS_POR_DEFECTO, type Preferencias } from '../../src/preferencias/preferencias';
import type { RepositorioPreferencias } from '../../src/preferencias/preferencias.repositorio';
import { ejemplo } from './preferencias.contrato';

export interface BancoHistorico {
  repo: RepositorioHistorico;
  torneo: RepositorioTorneo;
  preferencias: RepositorioPreferencias;
  reabrir: () => RepositorioHistorico;
}

/** Registro sintético mínimo (nombres inventados). */
export const registro = (id: string, extra: Partial<RegistroHistorico> = {}): RegistroHistorico => ({
  id, name: `Torneo ${id}`, date: '2026-03-07', year: '2026', organizer: 'Club de prueba', system: '', savedAt: '2026-03-08T10:00:00.000Z', poster: '',
  players: [{ name: 'Ana Prueba', club: 'Club Uno', nacion: 'Alemania', bando: 'Eje', baja: false, lista: {} }],
  standings: [{ rank: 1, name: 'Ana Prueba', club: 'Club Uno', nacion: 'Alemania', bando: 'Eje', baja: false, pts: 3, w: 1, d: 0, l: 0, favor: 5, contra: 2, diff: 3, sec: 0, ofi: 0, bli: 0, fub: 0, byes: 0, coef: 0 }],
  rounds: [[{ a: 'Ana Prueba', b: '__BYE__', res: '', da: '', db: '', sa: false, sb: false, oa: '', ob: '', ba: '', bb: '', fa: '', fb: '' }]],
  plan: [], awards: { cats: [], extras: [], votes: [] },
  ...extra,
});

const jugador = (id: string, name: string) => ({ id, name, club: '', nacion: '', baja: false });
const vacio = { players: [], nextId: 1, rounds: [] };

/** Comportamiento de cualquier repositorio del histórico; se ejecuta contra memoria y PostgreSQL. */
export function contratoHistorico(nombre: string, conBanco: (fn: (b: BancoHistorico) => Promise<void>) => Promise<void>): void {
  describe(`repositorio del histórico (${nombre})`, () => {
    it('empieza vacío: listar da [] y obtener, undefined', () => conBanco(async ({ repo }) => {
      expect(await repo.listar()).toEqual([]);
      expect(await repo.obtener('nada')).toBeUndefined();
    }));

    it('guardar y obtener devuelven el mismo registro, también desde otra instancia', () => conBanco(async ({ repo, reabrir }) => {
      await repo.guardar(registro('h1'));
      expect(await repo.obtener('h1')).toEqual(registro('h1'));
      expect(await reabrir().obtener('h1')).toEqual(registro('h1'));
    }));

    it('guardar con un id existente lo reemplaza (no duplica)', () => conBanco(async ({ repo }) => {
      await repo.guardar(registro('h1'));
      await repo.guardar(registro('h1', { name: 'Renombrado', date: '2027-01-02', year: '2027' }));
      const todos = await repo.listar();
      expect(todos).toHaveLength(1);
      expect(todos[0]).toMatchObject({ name: 'Renombrado', date: '2027-01-02', year: '2027' });
    }));

    it('un registro sin fecha se guarda y se devuelve con fecha vacía', () => conBanco(async ({ repo }) => {
      await repo.guardar(registro('h1', { date: '' }));
      expect((await repo.obtener('h1'))?.date).toBe('');
    }));

    it('listar devuelve todos ordenados por fecha de guardado y, si empatan, por id', () => conBanco(async ({ repo }) => {
      await repo.guardar(registro('hc', { savedAt: '2026-05-01T00:00:00.000Z' }));
      await repo.guardar(registro('hb', { savedAt: '2026-04-01T00:00:00.000Z' }));
      await repo.guardar(registro('ha', { savedAt: '2026-04-01T00:00:00.000Z' }));
      expect((await repo.listar()).map(r => r.id)).toEqual(['ha', 'hb', 'hc']);
    }));

    it('borrar devuelve true y lo elimina; con un id desconocido devuelve false', () => conBanco(async ({ repo }) => {
      await repo.guardar(registro('h1'));
      await repo.guardar(registro('h2'));
      expect(await repo.borrar('h1')).toBe(true);
      expect(await repo.borrar('h1')).toBe(false);
      expect((await repo.listar()).map(r => r.id)).toEqual(['h2']);
    }));

    it('lo devuelto es una copia: modificarlo no cambia lo guardado', () => conBanco(async ({ repo }) => {
      await repo.guardar(registro('h1'));
      const r = (await repo.obtener('h1'))!;
      r.name = 'Alterado';
      r.standings.length = 0;
      expect(await repo.obtener('h1')).toEqual(registro('h1'));
    }));

    it('el torneo activo recuerda a qué registro del histórico corresponde (histId) y lo conserva al guardar', () => conBanco(async ({ torneo }) => {
      await torneo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [], histId: 'h1' });
      expect(await torneo.cargar()).toEqual({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [], histId: 'h1' });
      await torneo.guardar({ players: [], nextId: 1, rounds: [] });
      expect((await torneo.cargar()).histId).toBeUndefined();
    }));

    describe('importar', () => {
      it('con una lista vacía no hace nada', () => conBanco(async ({ repo }) => {
        expect(await repo.importar([])).toEqual({ nuevos: 0, actualizados: 0 });
        expect(await repo.listar()).toEqual([]);
      }));

      it('añade los nuevos y reemplaza los que ya existían por id, contando cada caso; el resto no se toca', () => conBanco(async ({ repo, reabrir }) => {
        await repo.guardar(registro('h1', { name: 'Viejo' }));
        await repo.guardar(registro('h3'));
        const r = await repo.importar([registro('h1', { name: 'Entrante' }), registro('h2')]);
        expect(r).toEqual({ nuevos: 1, actualizados: 1 });
        const todos = await reabrir().listar();
        expect(todos.map(x => [x.id, x.name])).toEqual([['h1', 'Entrante'], ['h2', 'Torneo h2'], ['h3', 'Torneo h3']]);
      }));

      it('si un id viene repetido en el lote gana el último y cuenta una sola vez', () => conBanco(async ({ repo }) => {
        const r = await repo.importar([registro('h1', { name: 'Primero' }), registro('h1', { name: 'Segundo' })]);
        expect(r).toEqual({ nuevos: 1, actualizados: 0 });
        expect((await repo.obtener('h1'))?.name).toBe('Segundo');
      }));

      it('conserva los campos que el esquema no conoce', () => conBanco(async ({ repo }) => {
        await repo.importar([{ ...registro('h1'), notas: 'campo extra de prueba' } as RegistroHistorico]);
        expect(await repo.obtener('h1')).toMatchObject({ notas: 'campo extra de prueba' });
      }));
    });

    describe('cerrarTorneo', () => {
      const prefs = (): Preferencias => ({ ...ejemplo(), nombre: '', fecha: '', hoja: { ...ejemplo().hoja, fechaLugar: '' } });

      it('guarda el registro, vacía jugadores, rondas, siguiente id y histId, y aplica las preferencias dadas', () => conBanco(async ({ repo, torneo, preferencias }) => {
        await torneo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Berto')], nextId: 3, rounds: [{ matches: [] }], histId: 'h9' });
        await preferencias.guardar(ejemplo());
        await repo.cerrarTorneo(registro('h1'), prefs());
        expect(await repo.obtener('h1')).toEqual(registro('h1'));
        expect(await torneo.cargar()).toEqual(vacio);
        expect(await preferencias.cargar()).toEqual(prefs());
      }));

      it('reinicia también el sorteo de premios', () => conBanco(async ({ repo, torneo }) => {
        await torneo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Berto')], nextId: 3, rounds: [], sorteo: { orden: ['p2', 'p1'], incluirBajas: true } });
        await repo.cerrarTorneo(null, prefs());
        expect(await torneo.cargar()).toEqual(vacio);
      }));

      it('sin registro (null) descarta el torneo sin guardar nada en el histórico', () => conBanco(async ({ repo, torneo, preferencias }) => {
        await torneo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
        await repo.cerrarTorneo(null, prefs());
        expect(await repo.listar()).toEqual([]);
        expect(await torneo.cargar()).toEqual(vacio);
        expect(await preferencias.cargar()).toEqual(prefs());
      }));

      it('sin torneo activo previo no falla: deja las preferencias dadas y el torneo vacío', () => conBanco(async ({ repo, torneo, preferencias }) => {
        await repo.cerrarTorneo(null, prefs());
        expect(await torneo.cargar()).toEqual(vacio);
        expect(await preferencias.cargar()).toEqual(prefs());
      }));

      it('si el registro ya existía, lo reemplaza', () => conBanco(async ({ repo, torneo }) => {
        await repo.guardar(registro('h1', { name: 'Viejo' }));
        await torneo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [], histId: 'h1' });
        await repo.cerrarTorneo(registro('h1', { name: 'Nuevo' }), PREFERENCIAS_POR_DEFECTO as Preferencias);
        expect((await repo.listar()).map(r => r.name)).toEqual(['Nuevo']);
      }));
    });
  });
}
