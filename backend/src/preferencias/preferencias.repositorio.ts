import { preferenciasPorDefecto, type Preferencias } from './preferencias';

/** Persistencia de las preferencias del torneo activo. Hoy en memoria o PostgreSQL con la misma interfaz. */
export interface RepositorioPreferencias {
  /** Sin nada guardado devuelve los valores por defecto. Devuelve una copia. */
  cargar(): Promise<Preferencias>;
  /** Reemplaza todas las preferencias. */
  guardar(preferencias: Preferencias): Promise<void>;
}

export function crearRepositorioPreferenciasMemoria(): RepositorioPreferencias {
  let estado: Preferencias = preferenciasPorDefecto();
  return {
    cargar: () => Promise.resolve(structuredClone(estado)),
    guardar: p => { estado = structuredClone(p); return Promise.resolve(); },
  };
}
