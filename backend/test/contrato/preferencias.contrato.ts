import { describe, expect, it } from 'vitest';
import { PREFERENCIAS_POR_DEFECTO, type Preferencias } from '../../src/preferencias/preferencias';
import type { RepositorioPreferencias } from '../../src/preferencias/preferencias.repositorio';

export interface BancoPreferencias {
  repo: RepositorioPreferencias;
  reabrir: () => RepositorioPreferencias;
}

export const ejemplo = (): Preferencias => ({
  nombre: 'Torneo de prueba',
  fecha: '2027-03-06',
  puntos: { victoria: 4, empate: 2, derrota: 1, secundario: 0, descanso: 5 },
  rondasPrevistas: 5,
  evitarMismoClubEnSiguientes: true,
  clubesExentos: ['Club Uno', 'Club Dos'],
  hoja: { fechaLugar: 'Sábado 6 de marzo, local de pruebas', organizador: 'Club de prueba', lema: 'Lema de prueba', condiciones: ['1000 ptos', '20 dados'] },
});

/** Comportamiento de cualquier repositorio de preferencias; se ejecuta contra memoria y PostgreSQL. */
export function contratoPreferencias(nombre: string, conBanco: (fn: (b: BancoPreferencias) => Promise<void>) => Promise<void>): void {
  describe(`contrato de RepositorioPreferencias: ${nombre}`, () => {
    it('sin nada guardado devuelve los valores por defecto', () =>
      conBanco(async ({ repo }) => {
        expect(await repo.cargar()).toEqual(PREFERENCIAS_POR_DEFECTO);
      }));

    it('rondasPrevistas vale 3 por defecto y lo guardado se recupera, también desde otra instancia', () =>
      conBanco(async ({ repo, reabrir }) => {
        expect((await repo.cargar()).rondasPrevistas).toBe(3);
        await repo.guardar({ ...ejemplo(), rondasPrevistas: 12 });
        expect((await repo.cargar()).rondasPrevistas).toBe(12);
        expect((await reabrir().cargar()).rondasPrevistas).toBe(12);
      }));

    it('lo guardado se recupera igual, también desde otra instancia', () =>
      conBanco(async ({ repo, reabrir }) => {
        await repo.guardar(ejemplo());
        expect(await repo.cargar()).toEqual(ejemplo());
        expect(await reabrir().cargar()).toEqual(ejemplo());
      }));

    it('guardar reemplaza lo anterior por completo (listas incluidas)', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar(ejemplo());
        await repo.guardar({ ...PREFERENCIAS_POR_DEFECTO, nombre: 'Otro' });
        expect(await repo.cargar()).toEqual({ ...PREFERENCIAS_POR_DEFECTO, nombre: 'Otro' });
      }));

    it('una fecha vacía se guarda y se recupera como cadena vacía', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar({ ...ejemplo(), fecha: '' });
        expect((await repo.cargar()).fecha).toBe('');
      }));

    it('lo cargado es una copia: modificarlo no cambia lo guardado', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar(ejemplo());
        const copia = await repo.cargar();
        copia.nombre = 'Modificado';
        copia.clubesExentos.push('Otro club');
        copia.hoja.condiciones.length = 0;
        copia.puntos.victoria = 99;
        expect(await repo.cargar()).toEqual(ejemplo());
      }));

    it('lo devuelto por defecto tampoco comparte estado con otras cargas', () =>
      conBanco(async ({ repo }) => {
        (await repo.cargar()).clubesExentos.push('x');
        expect((await repo.cargar()).clubesExentos).toEqual([]);
      }));
  });
}
