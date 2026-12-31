// Caracterización de AF §4.4 (L2588–L2651): CSV de misiones y sorteo de escenarios.
import { scripted, die } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const nunca = () => { throw new Error('rng no debería usarse'); };
  const mision = (o = {}) => ({ sistema: 'S', num: '1', nombre_es: 'M1', zona: 'BORDE_LARGO', tipo_despliegue: 'POSICIONES_PREPARADAS', niebla_permitida: '', objetivos: '3 (centro)', ...o });

  /* ---------- parseCSV ---------- */

  test('parseCSV: quita BOM, detecta ";", cabeceras en minúsculas y valores recortados', () => {
    const rows = M.parseCSV('\uFEFF Sistema ;NUM;Nombre_ES\r\nSPAIN; 1 ;Misión uno\r\nSPAIN;2;Misión dos');
    assert.deepEqual(rows, [
      { sistema: 'SPAIN', num: '1', nombre_es: 'Misión uno' },
      { sistema: 'SPAIN', num: '2', nombre_es: 'Misión dos' },
    ]);
  });

  test('parseCSV: detecta "," cuando hay más comas que punto y coma en la cabecera', () => {
    assert.deepEqual(M.parseCSV('a,b,c\n1,2,3'), [{ a: '1', b: '2', c: '3' }]);
  });

  test('parseCSV: comillas dobles escapadas, delimitador y salto de línea dentro de comillas', () => {
    const rows = M.parseCSV('a;b\n"x;y";"dice ""hola""\nlinea2"');
    assert.deepEqual(rows, [{ a: 'x;y', b: 'dice "hola"\nlinea2' }]);
  });

  test('parseCSV: ignora filas vacías, admite CRLF/LF/CR y rellena celdas ausentes con ""', () => {
    assert.deepEqual(M.parseCSV('a;b\r\n\r\n1\r\n;\r\n3;4\r\n'), [{ a: '1', b: '' }, { a: '3', b: '4' }]);
    assert.deepEqual(M.parseCSV('a;b\r1;2'), [{ a: '1', b: '2' }]);
  });

  test('parseCSV: texto vacío o solo cabecera', () => {
    assert.deepEqual(M.parseCSV(''), []);
    assert.deepEqual(M.parseCSV('a;b'), []);
  });

  /* ---------- validateMissions ---------- */

  test('validateMissions: sin filas', () => {
    assert.deepEqual(M.validateMissions([]), ['El archivo no tiene misiones.']);
  });

  test('validateMissions: columnas obligatorias que faltan (una línea por columna)', () => {
    assert.deepEqual(M.validateMissions([{ sistema: 'S', num: '1', nombre_es: 'x' }]),
      ['Falta la columna obligatoria: zona', 'Falta la columna obligatoria: tipo_despliegue']);
  });

  test('validateMissions: válidas → sin errores', () => {
    assert.deepEqual(M.validateMissions([mision(), mision({ num: '2', nombre_es: 'M2' })]), []);
  });

  test('validateMissions: obligatorios, repetidas y num no entero (con número de fila real)', () => {
    assert.deepEqual(M.validateMissions([mision({ nombre_es: '' })]), ['Fila 2: sistema, num y nombre_es son obligatorios.']);
    assert.deepEqual(M.validateMissions([mision(), mision()]), ['Fila 3: misión repetida (S|1).']);
    assert.deepEqual(M.validateMissions([mision({ num: '1a' })]), ['Fila 2: num debe ser un numero entero.']);
    assert.deepEqual(M.validateMissions([mision({ num: '' })]), [
      'Fila 2: sistema, num y nombre_es son obligatorios.', 'Fila 2: num debe ser un numero entero.']);
  });

  test('validateMissions: devuelve como mucho 8 errores', () => {
    const rows = Array.from({ length: 12 }, (_, i) => mision({ num: 'x' + i }));
    assert.equal(M.validateMissions(rows).length, 8);
  });

  /* ---------- missionsToCSV ---------- */

  test('missionsToCSV: BOM, ";" y CRLF; entrecomilla ; " y saltos de línea', () => {
    const csv = M.missionsToCSV([mision({ nombre_es: 'a;b', notas: 'dice "hi"\nfin' })]);
    assert.ok(csv.startsWith('\uFEFF' + M.MISSION_COLS.join(';') + '\r\n'));
    assert.ok(csv.includes('"a;b"'));
    assert.ok(csv.includes('"dice ""hi""\nfin"'));
    assert.equal(csv.split('\r\n').length, 2);
  });

  test('missionsToCSV → parseCSV: ida y vuelta sin pérdida (todas las columnas como texto)', () => {
    const rows = [mision({ nombre_es: 'a;b', notas: 'dice "hi"\nfin', num: '7' })];
    const vuelta = M.parseCSV(M.missionsToCSV(rows));
    const esperado = rows.map(r => Object.fromEntries(M.MISSION_COLS.map(c => [c, r[c] == null ? '' : String(r[c])])));
    assert.deepEqual(vuelta, esperado);
  });

  /* ---------- rollObjectives ---------- */

  test('rollObjectives: [N]D<lados>+<base>', () => {
    assert.deepEqual(M.rollObjectives('1D4+3', scripted([0.99])), { text: '7 objetivos', value: 7, rolls: [4] });
    assert.deepEqual(M.rollObjectives('D3+4', scripted([0])), { text: '5 objetivos', value: 5, rolls: [1] });
    assert.deepEqual(M.rollObjectives(' 2d6 + 1', scripted([0, 0.99])), { text: '8 objetivos', value: 8, rolls: [1, 6] });
  });

  test('rollObjectives: texto que no es una tirada se devuelve tal cual, sin usar rng', () => {
    assert.deepEqual(M.rollObjectives('3 (centro)', nunca), { text: '3 (centro)', value: null });
    assert.deepEqual(M.rollObjectives('', nunca), { text: '', value: null });
    assert.deepEqual(M.rollObjectives(undefined, nunca), { text: '', value: null });
  });

  /* ---------- drawOne ---------- */

  test('drawOne: zona y despliegue fijos, sin rng', () => {
    assert.deepEqual(M.drawOne(mision(), nunca), {
      key: 'S|1', reveal: false, zona: 'BORDE_LARGO', tipo: 'POSICIONES_PREPARADAS', obj: { text: '3 (centro)', value: null } });
  });

  test('drawOne: zona SORTEO → D6 1–3 BORDE_LARGO, 4–6 CUADRANTES', () => {
    for (const [v, zona] of [[1, 'BORDE_LARGO'], [3, 'BORDE_LARGO'], [4, 'CUADRANTES'], [6, 'CUADRANTES']]) {
      const o = M.drawOne(mision({ zona: 'SORTEO' }), scripted([die(v)]));
      assert.deepEqual([o.zr, o.zona], [v, zona]);
    }
  });

  test('drawOne: despliegue SORTEO → 1–3 ENCUENTRO_COMPROMETIDO, 4–5 POSICIONES_PREPARADAS, 6 NIEBLA (si se permite)', () => {
    const m = mision({ tipo_despliegue: 'SORTEO', niebla_permitida: 'SI' });
    for (const [v, tipo] of [[1, 'ENCUENTRO_COMPROMETIDO'], [3, 'ENCUENTRO_COMPROMETIDO'], [4, 'POSICIONES_PREPARADAS'],
      [5, 'POSICIONES_PREPARADAS'], [6, 'NIEBLA_DE_GUERRA']]) {
      const o = M.drawOne(m, scripted([die(v)]));
      assert.deepEqual([o.tr, o.tre, o.tipo], [v, 0, tipo]);
    }
  });

  test('drawOne: si no se permite niebla, el 6 se repite y se cuenta en tre; orden de uso del rng: zona, despliegue, objetivos', () => {
    for (const niebla of ['', 'NO']) {
      const rng = scripted([die(5), die(6), die(6), die(2), 0.99]);
      const o = M.drawOne(mision({ zona: 'SORTEO', tipo_despliegue: 'SORTEO', niebla_permitida: niebla, objetivos: '1D4+3' }), rng);
      assert.deepEqual(o, { key: 'S|1', reveal: false, zr: 5, zona: 'CUADRANTES', tr: 2, tre: 2, tipo: 'ENCUENTRO_COMPROMETIDO',
        obj: { text: '7 objetivos', value: 7, rolls: [4] } });
      assert.equal(rng.remaining(), 0);
    }
  });

  /* ---------- shuffled / drawScenarios ---------- */

  test('shuffled: Fisher-Yates determinista y sin mutar la entrada', () => {
    const a = [1, 2, 3, 4];
    assert.deepEqual(M.shuffled(a, scripted([0, 0, 0])), [2, 3, 4, 1]);
    assert.deepEqual(a, [1, 2, 3, 4]);
  });

  test('drawScenarios: null si no hay suficientes; si no, n distintas ya sorteadas', () => {
    const pool = [mision({ num: '1' }), mision({ num: '2' }), mision({ num: '3' })];
    assert.equal(M.drawScenarios(pool, 4, nunca), null);
    const r = M.drawScenarios(pool, 2, scripted([0, 0]));
    assert.deepEqual(r.map(x => x.key), ['S|2', 'S|3']);
    assert.equal(M.drawRaffle(['a', 'b', 'c', 'd'], scripted([0, 0, 0])).join(), 'b,c,d,a');
  });
}
