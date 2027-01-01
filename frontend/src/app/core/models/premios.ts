/** Configuración de los premios del torneo activo (reemplazo completo en el servidor; las votaciones se conservan). */
export interface ConfiguracionPremios {
  oficiales: boolean;
  blindados: boolean;
  fubar: boolean;
  bandos: boolean;
  cuchara: boolean;
  deportividad: boolean;
  pintura: {
    activo: boolean;
    elegidaPorOrganizador: boolean;
    /** Id del jugador elegido, o `''`. */
    ganador: string;
    /** Jugadores que no participan en el concurso (no reciben votos). */
    excluidos: string[];
  };
  mejorDelClub: { activo: boolean; club: string; /** Id del jugador elegido, o `''`. */ elegido: string };
}

export type TipoVotacion = 'deportividad' | 'pintura';

/** Votante → candidato → nota 0–10. */
export type VotosPremios = Record<string, Record<string, number>>;

export interface Premios extends ConfiguracionPremios {
  votos: { deportividad: VotosPremios; pintura: VotosPremios };
}

export const PREMIOS_POR_DEFECTO: Premios = {
  oficiales: true, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: false,
  pintura: { activo: false, elegidaPorOrganizador: false, ganador: '', excluidos: [] },
  mejorDelClub: { activo: false, club: '', elegido: '' },
  votos: { deportividad: {}, pintura: {} },
};

export const MAX_CLUB = 100;
