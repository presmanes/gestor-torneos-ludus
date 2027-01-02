import { awardsCfg, awardsSummary, bandoDuel, diplomaPlan, type Bando, type Clasificado, type PremiosEntrada as PremiosMotor, type Votos } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo, TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import type { crearServicioClasificacion, FilaClasificacionDto } from '../clasificacion/clasificacion.service';
import { motorDe, premiosDe } from '../torneo/motor';
import type { PremiosEntrada, TipoVotacion, VotosEntrada } from './premios.esquemas';

type VotosDto = Record<string, Record<string, number>>;

export interface PremiosDto extends PremiosEntrada {
  /** Votaciones 0–10: votante → candidato → nota. */
  votos: { deportividad: VotosDto; pintura: VotosDto };
}

export interface GanadorDto { id: string; nombre: string }

export interface PremioFinalDto {
  clave: string;
  titulo: string;
  /** `cifra`: gana quien más suma; `votacion`: media de las notas; `mencion`: por clasificación o elegido a mano. */
  tipo: 'cifra' | 'votacion' | 'mencion';
  ganadores: GanadorDto[];
  /** Cifra ganadora o media de la votación. */
  valor?: number;
  votos?: number;
  /** Elegido a mano por el organizador. */
  manual?: boolean;
}

export interface FinalDto {
  rondas: number;
  /** Vacío mientras no haya resultados. */
  podio: Array<{ posicion: number; jugadorId: string; nombre: string; ejercito: string; bando: Bando | ''; puntos: number }>;
  premios: PremioFinalDto[];
  duelo: { aliados: number; eje: number; empates: number; espejo: number; total: number };
  clasificacion: FilaClasificacionDto[];
}

export interface DiplomasDto {
  /** Uno por ganador, en el orden de los tipos de diploma del motor. */
  diplomas: Array<{ id: string; titulo: string; nombre: string; jugadorId: string }>;
  /** Premios activos que aún no tienen ganador (no generan diploma). */
  sinGanador: string[];
}

const noExiste = (id: string): ErrorApi => new ErrorApi(409, 'REGLA_NEGOCIO', `No existe el jugador ${id}.`);

/** Notas del motor (`Num`) → número; se descartan las vacías. */
const votosDto = (v: Votos): VotosDto => {
  const salida: VotosDto = {};
  for (const [votante, notas] of Object.entries(v)) {
    const fila: Record<string, number> = {};
    for (const [candidato, nota] of Object.entries(notas)) {
      if (nota === '' || nota === null || nota === undefined) continue;
      const n = Number(nota);
      if (Number.isFinite(n)) fila[candidato] = n;
    }
    if (Object.keys(fila).length) salida[votante] = fila;
  }
  return salida;
};

const ganadores = (w: Clasificado[]): GanadorDto[] => w.map(x => ({ id: x.id, nombre: x.name }));

/** Las reglas de los premios (criterios, desempates, votaciones) viven en el motor; aquí solo se orquesta y se traduce. */
export function crearServicioPremios(repo: RepositorioTorneo, preferencias: RepositorioPreferencias, clasificacion: ReturnType<typeof crearServicioClasificacion>) {
  const dtoDe = (t: TorneoActivo): PremiosDto => {
    const a = premiosDe(t);
    const c = awardsCfg({ awards: a });
    return {
      oficiales: c.ofic, blindados: c.blind, fubar: c.fubar, bandos: c.bandos, cuchara: c.cuchara, deportividad: c.depor,
      pintura: { activo: c.pintura, elegidaPorOrganizador: c.pinturaOrg, ganador: c.pinturaPick, excluidos: Object.keys(c.pinturaNo).filter(k => c.pinturaNo[k]) },
      mejorDelClub: { activo: c.clubBest, club: c.club, elegido: c.clubPick },
      votos: { deportividad: votosDto(c.scores.depor), pintura: votosDto(c.scores.pintura) },
    };
  };

  return {
    async obtener(): Promise<PremiosDto> {
      return dtoDe(await repo.cargar());
    },

    /** Reemplaza la configuración y las elecciones; las votaciones ya guardadas se conservan. */
    async guardar(entrada: PremiosEntrada): Promise<PremiosDto> {
      const torneo = await repo.cargar();
      const existentes = new Set(torneo.players.map(p => p.id));
      for (const id of [entrada.pintura.ganador, entrada.mejorDelClub.elegido, ...entrada.pintura.excluidos]) {
        if (id !== '' && !existentes.has(id)) throw noExiste(id);
      }
      const previo = premiosDe(torneo);
      const nuevo: PremiosMotor = {
        ...(previo.scores && { scores: previo.scores }),
        ofic: entrada.oficiales, blind: entrada.blindados, fubar: entrada.fubar, bandos: entrada.bandos, cuchara: entrada.cuchara,
        depor: entrada.deportividad,
        pintura: entrada.pintura.activo, pinturaOrg: entrada.pintura.elegidaPorOrganizador, pinturaPick: entrada.pintura.ganador,
        pinturaNo: Object.fromEntries(entrada.pintura.excluidos.map(id => [id, true])),
        clubBest: entrada.mejorDelClub.activo, club: entrada.mejorDelClub.club, clubPick: entrada.mejorDelClub.elegido,
      };
      torneo.premios = nuevo;
      await repo.guardar(torneo);
      return dtoDe(torneo);
    },

    /** Reemplaza las notas de un votante. Un votante sin notas desaparece. */
    async guardarVotos(tipo: TipoVotacion, votante: string, entrada: VotosEntrada): Promise<PremiosDto> {
      const torneo = await repo.cargar();
      const existentes = new Set(torneo.players.map(p => p.id));
      if (!existentes.has(votante)) throw new ErrorApi(404, 'NO_ENCONTRADO', 'El jugador no existe.');
      const fila: Record<string, number> = {};
      for (const [candidato, nota] of Object.entries(entrada.notas)) {
        if (candidato === votante) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'Un jugador no puede votarse a sí mismo.');
        if (!existentes.has(candidato)) throw noExiste(candidato);
        if (nota !== null) fila[candidato] = nota;
      }
      const premios: PremiosMotor = { ...premiosDe(torneo) };
      const clave = tipo === 'deportividad' ? 'depor' : 'pintura';
      const scores = { ...(premios.scores ?? {}) };
      const votos: Votos = { ...(scores[clave] ?? {}) };
      if (Object.keys(fila).length) votos[votante] = fila; else delete votos[votante];
      scores[clave] = votos;
      premios.scores = scores;
      torneo.premios = premios;
      await repo.guardar(torneo);
      return dtoDe(torneo);
    },

    /** Diplomas a imprimir: quién recibe cada uno lo decide `diplomaPlan` del motor. */
    async diplomas(): Promise<DiplomasDto> {
      const torneo = await repo.cargar();
      const motor = { ...motorDe(torneo, await preferencias.cargar(), torneo.rounds), awards: premiosDe(torneo) };
      const plan = diplomaPlan(motor);
      return {
        diplomas: plan.items.map(i => ({ id: i.id, titulo: i.label, nombre: i.name, jugadorId: i.playerId })),
        sinGanador: plan.missing,
      };
    },

    /** Hoja de resultados finales: podio, premios activos, duelo de bandos y clasificación completa. */
    async final(): Promise<FinalDto> {
      const torneo = await repo.cargar();
      const motor = { ...motorDe(torneo, await preferencias.cargar(), torneo.rounds), awards: premiosDe(torneo) };
      const R = awardsSummary(motor);
      const hayDatos = R.standings.some(x => x.w + x.d + x.l + x.byes > 0);
      const d = bandoDuel(motor);
      return {
        rondas: torneo.rounds.length,
        podio: hayDatos ? R.podium.map(x => ({ posicion: x.rank, jugadorId: x.id, nombre: x.name, ejercito: x.nacion, bando: x.bando, puntos: x.pts })) : [],
        premios: [
          ...R.cats.map((c): PremioFinalDto => ({ clave: c.key, titulo: c.label, tipo: 'cifra', valor: c.max, ganadores: ganadores(c.winners) })),
          ...R.votes.map((c): PremioFinalDto => ({ clave: c.key, titulo: c.label, tipo: 'votacion', valor: c.max, votos: c.n, manual: !!c.manual, ganadores: ganadores(c.winners) })),
          ...R.extras.map((c): PremioFinalDto => ({ clave: c.key, titulo: c.label, tipo: 'mencion', manual: !!c.manual, ganadores: ganadores(c.winners) })),
        ],
        duelo: { aliados: d.Aliados, eje: d.Eje, empates: d.empates, espejo: d.espejo, total: d.total },
        clasificacion: await clasificacion.calcular(),
      };
    },
  };
}
