export interface Organizador {
  usuario: string;
  hash: string;
}

/** Cuentas de organizador. El usuario se guarda y se busca en minúsculas y sin espacios alrededor. */
export interface RepositorioOrganizadores {
  buscar(usuario: string): Promise<Organizador | undefined>;
  /** Crea la cuenta o, si existe, reemplaza su hash. */
  guardar(usuario: string, hash: string): Promise<void>;
  /** No falla si no existe. */
  eliminar(usuario: string): Promise<void>;
}

export const normalizarUsuario = (usuario: string): string => usuario.trim().toLowerCase();

export function crearRepositorioOrganizadoresMemoria(): RepositorioOrganizadores {
  const cuentas = new Map<string, string>();
  return {
    buscar: async usuario => {
      const u = normalizarUsuario(usuario);
      const hash = cuentas.get(u);
      return hash === undefined ? undefined : { usuario: u, hash };
    },
    guardar: async (usuario, hash) => { cuentas.set(normalizarUsuario(usuario), hash); },
    eliminar: async usuario => { cuentas.delete(normalizarUsuario(usuario)); },
  };
}
