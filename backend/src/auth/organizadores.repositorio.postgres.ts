import type { Pool } from 'pg';
import { normalizarUsuario, type Organizador, type RepositorioOrganizadores } from './organizadores.repositorio';

export function crearRepositorioOrganizadoresPostgres(pool: Pool): RepositorioOrganizadores {
  return {
    async buscar(usuario): Promise<Organizador | undefined> {
      const r = await pool.query<Organizador>('SELECT usuario, hash FROM organizador WHERE usuario = $1', [normalizarUsuario(usuario)]);
      return r.rows[0];
    },
    async guardar(usuario, hash): Promise<void> {
      await pool.query(
        'INSERT INTO organizador (usuario, hash) VALUES ($1, $2) ON CONFLICT (usuario) DO UPDATE SET hash = EXCLUDED.hash',
        [normalizarUsuario(usuario), hash],
      );
    },
    async eliminar(usuario): Promise<void> {
      await pool.query('DELETE FROM organizador WHERE usuario = $1', [normalizarUsuario(usuario)]);
    },
  };
}
