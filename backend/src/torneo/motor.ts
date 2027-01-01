import type { PremiosEntrada, Ronda, TorneoMotor } from '@gestor-torneos/engine';
import type { TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { Preferencias } from '../preferencias/preferencias';

/** Motor de emparejamiento con los ajustes de las preferencias (las reglas viven en el motor). */
export const motorDe = (t: TorneoActivo, p: Preferencias, rounds: Ronda[]): TorneoMotor => ({
  players: t.players,
  rounds,
  settings: {
    ptsWin: p.puntos.victoria, ptsDraw: p.puntos.empate, ptsLoss: p.puntos.derrota, ptsSec: p.puntos.secundario, byePts: p.puntos.descanso,
    avoidClubLater: p.evitarMismoClubEnSiguientes,
  },
  clubExceptions: p.clubesExentos,
});

/** Premios del torneo para el motor. Sin club escrito no hay «mejor del club» (el motor supondría el club LUDUS). */
export const premiosDe = (t: TorneoActivo): PremiosEntrada => ({ ...t.premios, club: t.premios?.club ?? '' });
