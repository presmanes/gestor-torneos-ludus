// Genera los golden files ejecutando el motor del PROTOTIPO con datos sintéticos y semillas fijas.
// Uso: `npm run golden:update` (reescribe test/golden/*.json). Revisar el diff antes de aceptarlo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadMotor } from './load-motor.mjs';
import { mulberry32, makePlayers, makeTournament } from './synthetic.mjs';

export const GOLDEN_DIR = new URL('../test/golden/', import.meta.url);
const NOW = new Date('2026-06-15T12:00:00Z');

// Misiones inventadas (no son las SPAIN/HISPANIA del prototipo: licencia sin verificar).
const MISIONES = [
  { sistema: 'SIM', num: '1', nombre_es: 'Misión sintética 1', zona: 'SORTEO', tipo_despliegue: 'SORTEO', niebla_permitida: 'SI', objetivos: '1D4+3' },
  { sistema: 'SIM', num: '2', nombre_es: 'Misión sintética 2', zona: 'BORDE_LARGO', tipo_despliegue: 'SORTEO', niebla_permitida: 'NO', objetivos: '2D3+1' },
  { sistema: 'SIM', num: '3', nombre_es: 'Misión sintética 3', zona: 'CUADRANTES', tipo_despliegue: 'POSICIONES_PREPARADAS', niebla_permitida: 'NO', objetivos: '3 (centro)' },
  { sistema: 'SIM', num: '4', nombre_es: 'Misión sintética 4', zona: 'SORTEO', tipo_despliegue: 'ENCUENTRO_COMPROMETIDO', niebla_permitida: 'SI', objetivos: 'D6+2' },
  { sistema: 'SIM', num: '5', nombre_es: 'Misión sintética 5', zona: 'BORDE_CORTO', tipo_despliegue: 'SORTEO', niebla_permitida: '', objetivos: '5' },
  { sistema: 'SIM', num: '6', nombre_es: 'Misión sintética 6', zona: 'ESPECIAL', tipo_despliegue: 'ESPECIAL', niebla_permitida: 'NO', objetivos: '1D4+1' },
];

const ent = (rng, n) => Math.floor(rng() * n);

function simular(M, { jugadores, rondas, semilla, avoidClubLater = false, bajaTras = null, fijados = {} }) {
  const rng = mulberry32(semilla);
  const s = makeTournament(makePlayers(jugadores, mulberry32(semilla + 1000)));
  s.name = `Simulación ${jugadores}j/${rondas}r/s${semilla}`;
  s.histId = `golden-${jugadores}-${rondas}-${semilla}`;
  s.settings.avoidClubLater = avoidClubLater;
  s.scen = { system: 'SIM', selected: {}, numRounds: rondas, plan: M.drawScenarios(MISIONES, Math.min(rondas, MISIONES.length), rng) };

  const salida = { escenarios: s.scen.plan, rounds: [] };
  for (let r = 1; r <= rondas; r++) {
    const g = M.generateRound(s, fijados[r] || [], rng);
    g.matches.forEach(m => {
      if (m.b === M.BYE) return;
      m.res = 'ABE'[ent(rng, 3)];
      m.da = ent(rng, 8); m.db = ent(rng, 8);
      m.sa = rng() < 0.3; m.sb = rng() < 0.3;
      m.oa = ent(rng, 3); m.ob = ent(rng, 3); m.ba = ent(rng, 3); m.bb = ent(rng, 3); m.fa = ent(rng, 3); m.fb = ent(rng, 3);
    });
    s.rounds.push({ matches: g.matches, locks: fijados[r] || [] });
    salida.rounds.push({
      round: r, activos: s.players.filter(p => !p.baja).length,
      matches: g.matches, warnings: g.warnings, standings: M.computeStandings(s),
    });
    if (bajaTras === r) s.players[2].baja = true;
  }

  const votos = key => Object.fromEntries(s.players.map(v => [v.id,
    Object.fromEntries(s.players.filter(c => c.id !== v.id).map(c => [c.id, ent(rng, 11)]))]));
  s.awards = { depor: true, pintura: true, clubBest: true, club: 'Club Alfa', scores: { depor: votos('depor'), pintura: votos('pintura') } };

  salida.final = {
    awards: M.awardsSummary(s), diplomas: M.diplomaPlan(s), bandoDuel: M.bandoDuel(s),
    listStats: M.listStats(s, false), listStatsAll: M.listStats(s, true),
  };
  salida.archivo = M.archiveTournament(s, MISIONES, NOW);
  salida.histStats = M.histStats([salida.archivo]);
  return salida;
}

export function buildGolden(M = loadMotor()) {
  const out = {
    'torneo-16j-6r': simular(M, { jugadores: 16, rondas: 6, semilla: 101 }),
    'torneo-15j-5r-impar': simular(M, { jugadores: 15, rondas: 5, semilla: 202 }),
    'torneo-10j-5r-club-baja-fijados': simular(M, { jugadores: 10, rondas: 5, semilla: 303, avoidClubLater: true, bajaTras: 2,
      fijados: { 1: [['p1', 'p2']], 3: [['p4', M.BYE]] } }),
  };
  // Sorteo de escenarios y de premios, con semilla.
  const rng = mulberry32(404);
  out['sorteos'] = {
    escenarios: M.drawScenarios(MISIONES, 4, rng),
    insuficientes: M.drawScenarios(MISIONES, 7, rng),
    raffle: M.drawRaffle(['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], rng),
  };
  // Ida y vuelta por JSON: lo que se compara es exactamente lo que se guarda.
  return JSON.parse(JSON.stringify(out));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(GOLDEN_DIR, { recursive: true });
  for (const [nombre, datos] of Object.entries(buildGolden())) {
    writeFileSync(new URL(`${nombre}.json`, GOLDEN_DIR), JSON.stringify(datos, null, 1) + '\n');
    console.log('escrito', nombre + '.json');
  }
}
