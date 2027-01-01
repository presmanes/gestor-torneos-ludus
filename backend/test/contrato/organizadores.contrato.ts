import { describe, expect, it } from 'vitest';
import type { RepositorioOrganizadores } from '../../src/auth/organizadores.repositorio';

export interface BancoOrganizadores {
  repo: RepositorioOrganizadores;
  reabrir: () => RepositorioOrganizadores;
}

/** Comportamiento de cualquier repositorio de organizadores; se ejecuta contra memoria y PostgreSQL. */
export function contratoOrganizadores(nombre: string, conBanco: (fn: (b: BancoOrganizadores) => Promise<void>) => Promise<void>): void {
  describe(`contrato de RepositorioOrganizadores: ${nombre}`, () => {
    it('un usuario que no existe devuelve undefined', () =>
      conBanco(async ({ repo }) => {
        expect(await repo.buscar('nadie')).toBeUndefined();
      }));

    it('lo guardado se recupera, también desde otra instancia', () =>
      conBanco(async ({ repo, reabrir }) => {
        await repo.guardar('ana', '$2b$04$hash-de-prueba');
        expect(await repo.buscar('ana')).toEqual({ usuario: 'ana', hash: '$2b$04$hash-de-prueba' });
        expect(await reabrir().buscar('ana')).toEqual({ usuario: 'ana', hash: '$2b$04$hash-de-prueba' });
      }));

    it('el usuario se guarda y se busca en minúsculas y sin espacios alrededor', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar('  Ana.Org ', 'h1');
        expect((await repo.buscar('ANA.ORG'))?.usuario).toBe('ana.org');
      }));

    it('guardar con un usuario existente reemplaza el hash (no duplica)', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar('ana', 'h1');
        await repo.guardar('ANA', 'h2');
        expect(await repo.buscar('ana')).toEqual({ usuario: 'ana', hash: 'h2' });
      }));

    it('eliminar borra la cuenta y no falla si no existe', () =>
      conBanco(async ({ repo }) => {
        await repo.guardar('ana', 'h1');
        await repo.eliminar('Ana');
        expect(await repo.buscar('ana')).toBeUndefined();
        await expect(repo.eliminar('ana')).resolves.toBeUndefined();
      }));
  });
}
