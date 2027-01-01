import type { Ronda, TorneoMotor } from '@gestor-torneos/engine';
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
