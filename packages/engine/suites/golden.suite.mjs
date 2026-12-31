// Golden files: salidas del motor del PROTOTIPO para simulaciones sintéticas con semilla fija.
// Si este test falla, el comportamiento del motor ha cambiado: revisar el diff antes de regenerar
// (`npm run golden:update`). El port a TypeScript deberá pasar estos mismos ficheros.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildGolden, GOLDEN_DIR } from '../tools/generate-golden.mjs';

export function suite(M, test, assert) {
  const goldens = buildGolden(M);
  const enDisco = () => readdirSync(fileURLToPath(GOLDEN_DIR)).filter(f => f.endsWith('.json')).sort();

  test('la generación es determinista (dos ejecuciones dan lo mismo)', () => {
    assert.deepEqual(buildGolden(M), goldens);
  });

  test('hay un fichero golden por escenario, y ninguno de más', () => {
    assert.deepEqual(enDisco(), Object.keys(goldens).map(n => n + '.json').sort());
  });

  for (const [nombre, actual] of Object.entries(goldens)) {
    test(`golden ${nombre}: coincide con el fichero guardado`, () => {
      const guardado = JSON.parse(readFileSync(new URL(`${nombre}.json`, GOLDEN_DIR), 'utf8'));
      assert.deepEqual(actual, guardado);
    });
  }

  test('invariantes de las simulaciones: cada ronda empareja a todos los activos una sola vez y sin avisos de truncado', () => {
    for (const [nombre, g] of Object.entries(goldens)) {
      if (!g.rounds) continue;
      for (const r of g.rounds) {
        const ids = r.matches.flatMap(m => (m.b === '__BYE__' ? [m.a] : [m.a, m.b]));
        assert.equal(new Set(ids).size, ids.length, `${nombre} ronda ${r.round}: jugador repetido`);
        assert.equal(ids.length, r.activos, `${nombre} ronda ${r.round}: faltan jugadores`);
        assert.ok(!r.warnings.some(w => /aproximado|No se pudo/.test(w)), `${nombre} ronda ${r.round}: ${r.warnings}`);
      }
    }
  });
}
