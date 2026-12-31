// Caracterización de AF §4.5 y §4.8 (L2653–L2715, L2835–L2867): premios, votaciones, duelo de bandos y diplomas.
import { makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const BYE = M.BYE;

  const jug = (id, name, nacion, extra = {}) => ({ id, name, club: '', nacion, baja: false, lista: {}, ...extra });
  const cuatro = () => [jug('p1', 'A', 'Alemania'), jug('p2', 'B', 'USA'), jug('p3', 'C', 'Alemania'), jug('p4', 'D', 'Australia')];
  const torneo = (players, rondas = [], extra = {}) => {
    const s = makeTournament(players, extra);
    s.rounds = rondas.map(matches => ({ matches, locks: [] }));
    return s;
  };
  const ids = l => l.map(x => x.id);

  // R1: A(Eje) 5-2 B(Aliados); C(Eje) 3-3 D(Aliados).
  // Clasificación: A(3), C(1), D(1), B(0). ofi: A2 B0 C2 D1. bli: A1 B3 C0 D0. fub: A0 B4 C1 D1.
  const base = () => torneo(cuatro(), [[
    { a: 'p1', b: 'p2', res: 'A', da: 5, db: 2, oa: 2, ob: 0, ba: 1, bb: 3, fa: 0, fb: 4 },
    { a: 'p3', b: 'p4', res: 'E', da: 3, db: 3, oa: 2, ob: 1, ba: 0, bb: 0, fa: 1, fb: 1 },
  ]]);

  test('premisas: USA y Australia son Aliados; Alemania es Eje', () => {
    assert.deepEqual(['USA', 'Australia', 'Alemania'].map(M.bandoOf), ['Aliados', 'Aliados', 'Eje']);
  });

  /* ---------- awardsCfg ---------- */

  test('awardsCfg: valores por defecto', () => {
    assert.deepEqual(M.awardsCfg({}), {
      ofic: true, blind: true, fubar: true, depor: false, pintura: false, clubPick: '', bandos: true, cuchara: true,
      clubBest: false, club: 'LUDUS', scores: { depor: {}, pintura: {} }, pinturaOrg: false, pinturaPick: '', pinturaNo: {} });
  });

  test('awardsCfg: false explícito desactiva; club vacío se respeta (solo null/undefined usa LUDUS)', () => {
    const c = M.awardsCfg({ awards: { ofic: false, bandos: false, club: '' } });
    assert.deepEqual([c.ofic, c.blind, c.bandos, c.club], [false, true, false, '']);
  });

  /* ---------- categorías por estadística ---------- */

  test('podio y categorías: ofic (desempate: menos dados a favor), blind y fubar', () => {
    const R = M.awardsSummary(base());
    assert.deepEqual(ids(R.podium), ['p1', 'p3', 'p4']);
    assert.deepEqual(R.cats.map(c => [c.key, c.label, c.max, ids(c.winners)]), [
      ['ofic', 'Más oficiales enemigos muertos', 2, ['p3']], // A y C empatan a 2; C tiene 3 dados a favor frente a 5
      ['blind', 'Más blindados destruidos', 3, ['p2']],
      ['fubar', 'Premio FUBAR (más malas tiradas)', 4, ['p2']],
    ]);
  });

  test('fubar: empate → mejor posición en la clasificación', () => {
    const s = torneo(cuatro(), [[{ a: 'p1', b: 'p2', res: 'A', fa: 2, fb: 2 }]]);
    const f = M.awardsSummary(s).cats.find(c => c.key === 'fubar');
    assert.deepEqual([f.max, ids(f.winners)], [2, ['p1']]);
  });

  test('si el máximo es 0 no hay ganadores', () => {
    const s = torneo(cuatro(), [[{ a: 'p1', b: 'p2', res: 'A' }]]);
    for (const c of M.awardsSummary(s).cats) assert.deepEqual([c.max, c.winners], [0, []], c.key);
  });

  test('categorías desactivadas no aparecen', () => {
    const s = base();
    s.awards = { ofic: false, blind: false, fubar: false, bandos: false, cuchara: false };
    const R = M.awardsSummary(s);
    assert.deepEqual([R.cats, R.extras, R.votes], [[], [], []]);
  });

  /* ---------- extras: bandos, club, cuchara ---------- */

  test('mejor Aliado / Eje y cuchara de madera', () => {
    const R = M.awardsSummary(base());
    assert.deepEqual(R.extras.map(e => [e.key, ids(e.winners)]), [['aliados', ['p4']], ['eje', ['p1']], ['cuchara', ['p2']]]);
  });

  test('sin datos jugados: ni bandos ni cuchara tienen ganador, pero el podio sigue siendo los 3 primeros alfabéticos', () => {
    const R = M.awardsSummary(torneo(cuatro()));
    assert.deepEqual(R.extras.map(e => [e.key, e.winners]), [['aliados', []], ['eje', []], ['cuchara', []]]);
    assert.deepEqual(ids(R.podium), ['p1', 'p2', 'p3']);
  });

  test('cuchara: empate total → más oficiales propios perdidos, luego blindados, luego FUBAR', () => {
    // Fondo: B y D (0 pts, diff 0, coef 0). ofiSuf: B = oa de A-B; D = oa de C-D.
    const mk = (oaAB, oaCD) => torneo(cuatro(), [[{ a: 'p1', b: 'p2', res: 'A', oa: oaAB }, { a: 'p3', b: 'p4', res: 'A', oa: oaCD }]]);
    const cuchara = s => ids(M.awardsSummary(s).extras.find(e => e.key === 'cuchara').winners);
    assert.deepEqual(cuchara(mk(1, 3)), ['p4']);
    assert.deepEqual(cuchara(mk(3, 1)), ['p2']);
    assert.deepEqual(cuchara(mk(0, 0)), ['p2', 'p4']); // empate completo: comparten
  });

  test('cuchara ignora a las bajas', () => {
    const ps = cuatro();
    ps[1].baja = true; // B sería el único último; sin él, C y D (1 pt, diff 0, coef 0) empatan y comparten
    const s = torneo(ps, [[{ a: 'p1', b: 'p2', res: 'A' }, { a: 'p3', b: 'p4', res: 'E' }]]);
    assert.deepEqual(ids(M.awardsSummary(s).extras.find(e => e.key === 'cuchara').winners), ['p3', 'p4']);
  });

  test('mejor del club: por nombre de club sin distinguir mayúsculas/espacios; elección manual (clubPick) manda', () => {
    const s = base();
    s.players[0].club = 'Club Alfa'; s.players[2].club = ' club alfa ';
    s.awards = { clubBest: true, club: 'Club Alfa', bandos: false, cuchara: false };
    let e = M.awardsSummary(s).extras[0];
    assert.deepEqual([e.key, e.label, e.manual, ids(e.winners)], ['club', 'Mejor jugador del club Club Alfa', false, ['p1']]);
    s.awards.clubPick = 'p3';
    e = M.awardsSummary(s).extras[0];
    assert.deepEqual([e.manual, ids(e.winners)], [true, ['p3']]);
    s.awards.clubPick = 'p2'; // no es del club: se ignora
    e = M.awardsSummary(s).extras[0];
    assert.deepEqual([e.manual, ids(e.winners)], [false, ['p1']]);
  });

  /* ---------- votaciones ---------- */

  const votos = () => {
    const s = torneo(cuatro());
    s.awards = { depor: true, bandos: false, cuchara: false, ofic: false, blind: false, fubar: false, scores: { depor: {
      p1: { p1: 10, p2: 8, p3: 6, p4: '' },   // el voto a sí mismo se ignora; '' se ignora
      p2: { p1: 10, p3: 4, p4: 15 },          // 15 se acota a 10
      p3: { p1: 9, p2: 'x' },                 // no numérico se ignora
      p4: { p3: -5 },                         // -5 se acota a 0
      zz: { p1: 0 },                          // votante inexistente se ignora
    } } };
    return s;
  };

  test('voteRanking: media acotada a [0,10], sin autovotos ni votos inválidos; orden por media, nº de votos y nombre', () => {
    const r = M.voteRanking(votos(), 'depor');
    assert.deepEqual(r.map(x => [x.id, x.sum, x.n]), [['p4', 10, 1], ['p1', 19, 2], ['p2', 8, 1], ['p3', 10, 3]]);
    assert.deepEqual(r.map(x => +x.avg.toFixed(3)), [10, 9.5, 8, 3.333]);
  });

  test('premio de deportividad: ganador con la media más alta; max redondeado a 2 decimales', () => {
    const d = M.awardsSummary(votos()).votes[0];
    assert.deepEqual([d.key, d.label, d.max, d.n, d.unit, ids(d.winners)], ['depor', 'Premio a la deportividad', 10, 1, 'media', ['p4']]);
    const s = torneo(cuatro());
    s.awards = { depor: true, scores: { depor: { p2: { p1: 8 }, p3: { p1: 8 }, p4: { p1: 9 } } } };
    const v = M.awardsSummary(s).votes[0];
    assert.deepEqual([v.max, v.n, ids(v.winners)], [8.33, 3, ['p1']]);
  });

  test('empate de media y de nº de votos: comparten premio; sin votos: sin ganador', () => {
    const s = torneo(cuatro());
    s.awards = { depor: true, scores: { depor: { p3: { p1: 7, p2: 7 } } } };
    assert.deepEqual(ids(M.awardsSummary(s).votes[0].winners), ['p1', 'p2']);
    s.awards = { depor: true };
    assert.deepEqual(M.awardsSummary(s).votes[0], { key: 'depor', label: 'Premio a la deportividad', max: 0, n: 0, winners: [], unit: 'media' });
  });

  test('pintura: pinturaNo excluye de recibir votos; pinturaOrg usa la elección manual', () => {
    const s = torneo(cuatro());
    s.awards = { pintura: true, pinturaNo: { p1: true }, scores: { pintura: { p2: { p1: 10, p3: 5 }, p3: { p1: 10, p2: 6 } } } };
    assert.deepEqual(M.voteRanking(s, 'pintura').map(x => x.id), ['p2', 'p3', 'p4']);
    assert.deepEqual(ids(M.awardsSummary(s).votes[0].winners), ['p2']);
    s.awards = { pintura: true, pinturaOrg: true, pinturaPick: 'p3' };
    const v = M.awardsSummary(s).votes[0];
    assert.deepEqual([v.manual, v.max, v.n, ids(v.winners)], [true, 0, 0, ['p3']]);
    s.awards.pinturaPick = 'zz';
    assert.deepEqual(M.awardsSummary(s).votes[0].winners, []);
  });

  /* ---------- duelo de bandos ---------- */

  test('bandoDuel: solo cuentan partidas entre bandos distintos; espejo aparte; sin resultado, BYE y desconocidos se ignoran', () => {
    const ps = [...cuatro(), jug('p5', 'E', 'Marte')];
    const s = torneo(ps, [
      [{ a: 'p1', b: 'p2', res: 'A' }, { a: 'p3', b: 'p4', res: 'E' }, { a: 'p5', b: BYE, res: '' }],
      [{ a: 'p1', b: 'p3', res: 'A' }, { a: 'p2', b: 'p4', res: 'B' }, { a: 'p1', b: 'p4', res: '' }, { a: 'p5', b: 'p1', res: 'A' }],
    ]);
    assert.deepEqual(M.bandoDuel(s), { Aliados: 0, Eje: 1, empates: 1, espejo: 2, total: 2 });
    s.rounds.push({ matches: [{ a: 'p1', b: 'p2', res: 'B' }], locks: [] });
    assert.deepEqual(M.bandoDuel(s), { Aliados: 1, Eje: 1, empates: 1, espejo: 2, total: 3 });
  });

  /* ---------- diplomas ---------- */

  test('diplomaPlan: un diploma por ganador; sin faltantes cuando todo tiene ganador', () => {
    const { items, missing } = M.diplomaPlan(base());
    assert.deepEqual(missing, []);
    assert.deepEqual(items.map(i => [i.id, i.name, i.playerId]), [
      ['p1', 'A', 'p1'], ['p2', 'C', 'p3'], ['p3', 'D', 'p4'], ['eje', 'A', 'p1'], ['ali', 'D', 'p4'],
      ['cuc', 'B', 'p2'], ['tan', 'B', 'p2'], ['ofi', 'C', 'p3'], ['fub', 'B', 'p2'],
    ]);
  });

  test('diplomaPlan: sin datos, los premios activos sin ganador se listan en "missing" (deportividad y pintura desactivadas no)', () => {
    const { items, missing } = M.diplomaPlan(torneo(cuatro()));
    assert.deepEqual(items, []);
    assert.deepEqual(missing, ['Primer clasificado', 'Segundo clasificado', 'Tercer clasificado', 'Mejor ejército del Eje',
      'Mejor ejército Aliado', 'Cuchara de palo', 'Destructor de tanques', 'Eliminador de oficiales', 'FuBAR Team']);
  });

  test('diplomaPlan: un empate genera un diploma por ganador', () => {
    const s = torneo(cuatro(), [[{ a: 'p1', b: 'p2', res: 'A', oa: 1 }, { a: 'p3', b: 'p4', res: 'A', oa: 3 }]]);
    s.awards = { ofic: true, blind: false, fubar: false, bandos: false, cuchara: true };
    const ofi = M.diplomaPlan(s).items.filter(i => i.id === 'ofi');
    assert.deepEqual(ofi.map(i => i.playerId), ['p3']); // C mató 3 oficiales; A, 1
    const cuc = M.diplomaPlan(s).items.filter(i => i.id === 'cuc');
    assert.deepEqual(cuc.map(i => i.playerId), ['p4']); // D perdió 3 oficiales; B, 1
  });
}
