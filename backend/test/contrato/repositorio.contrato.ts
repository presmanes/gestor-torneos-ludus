import { describe, expect, it } from 'vitest';
import type { Jugador, Ronda } from '@gestor-torneos/engine';
import type { RepositorioTorneo, TorneoActivo } from '../../src/jugadores/jugadores.repositorio';

/** Una instancia lista para probar y una forma de «reabrirla» (nuevo objeto sobre el mismo almacén). */
export interface Banco {
  repo: RepositorioTorneo;
  reabrir: () => RepositorioTorneo;
}

const jugador = (id: string, name: string, extra: Partial<Jugador> = {}): Jugador => ({ id, name, club: '', nacion: '', baja: false, ...extra });
const ronda = (n: number): Ronda => ({ matches: [{ a: 'p1', b: 'p2', res: n % 2 ? 'A' : 'B', da: 3, sa: true }], locks: [['p1', 'p2']] });

/**
 * Comportamiento que debe cumplir CUALQUIER repositorio del torneo activo. Se ejecuta contra la implementación en
 * memoria y contra PostgreSQL: así la API se comporta igual con una u otra.
 */
export function contratoRepositorio(nombre: string, conBanco: (fn: (b: Banco) => Promise<void>) => Promise<void>): void {
  describe(`contrato de RepositorioTorneo: ${nombre}`, () => {
    it('sin nada guardado devuelve un torneo vacío', () =>
      conBanco(async ({ repo }) => {
        expect(await repo.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
      }));

    it('lo guardado se recupera igual, también desde otra instancia', () =>
      conBanco(async ({ repo, reabrir }) => {
        const estado: TorneoActivo = {
          players: [jugador('p1', 'Ana López', { club: 'Club Uno', nacion: 'USA', lista: { dados: 8, inf: 3 } }), jugador('p2', 'Berto', { baja: true })],
          nextId: 3,
          rounds: [ronda(1), ronda(2)],
        };
        await repo.guardar(estado);
        expect(await repo.cargar()).toEqual(estado);
        expect(await reabrir().cargar()).toEqual(estado);
      }));

    it('conserva el orden de los jugadores (no el de los ids)', () =>
      conBanco(async ({ repo }) => {
        const players = [jugador('p2', 'Zoe'), jugador('p10', 'Ana'), jugador('p1', 'Berto')];
        await repo.guardar({ players, nextId: 11, rounds: [] });
        expect((await repo.cargar()).players.map(p => p.id)).toEqual(['p2', 'p10', 'p1']);
      }));

    it('los premios (configuración y votaciones) se guardan, se recuperan y se reemplazan; sin premios no aparece la clave', () =>
      conBanco(async ({ repo, reabrir }) => {
        const premios = { depor: true, club: 'Club Uno', scores: { depor: { p1: { p2: 8 } } } };
        await repo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Beto')], nextId: 3, rounds: [], premios });
        expect((await repo.cargar()).premios).toEqual(premios);
        expect((await reabrir().cargar()).premios).toEqual(premios);
        await repo.guardar({ players: [], nextId: 1, rounds: [] });
        expect(await repo.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
      }));

    it('el sorteo de premios se guarda, se recupera y se reemplaza; sin sorteo no aparece la clave', () =>
      conBanco(async ({ repo, reabrir }) => {
        const sorteo = { orden: ['p2', 'p1'], incluirBajas: false };
        await repo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Beto')], nextId: 3, rounds: [], sorteo });
        expect((await repo.cargar()).sorteo).toEqual(sorteo);
        expect((await reabrir().cargar()).sorteo).toEqual(sorteo);
        await repo.guardar({ players: [], nextId: 1, rounds: [] });
        expect(await repo.cargar()).toEqual({ players: [], nextId: 1, rounds: [] });
      }));

    it('guardar reemplaza el estado anterior (quita jugadores y rondas)', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar({ players: [jugador('p1', 'Ana'), jugador('p2', 'Berto')], nextId: 3, rounds: [ronda(1), ronda(2)] });
        await repo.guardar({ players: [jugador('p2', 'Berto')], nextId: 3, rounds: [ronda(1)] });
        const r = await repo.cargar();
        expect(r.players.map(p => p.id)).toEqual(['p2']);
        expect(r.rounds).toHaveLength(1);
      }));

    it('lo cargado es una copia: modificarlo no cambia lo guardado', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
        const copia = await repo.cargar();
        copia.players[0]!.name = 'Otro';
        copia.players.push(jugador('p2', 'Berto'));
        expect((await repo.cargar()).players.map(p => p.name)).toEqual(['Ana']);
      }));

    it('un jugador sin lista no gana una lista vacía al guardarse', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar({ players: [jugador('p1', 'Ana')], nextId: 2, rounds: [] });
        expect('lista' in (await repo.cargar()).players[0]!).toBe(false);
      }));
  });
}
