// Carga el bloque MOTOR del prototipo (L2437–L2867) en memoria, sin copiarlo al repo.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HTML = fileURLToPath(new URL('../../../gestor_torneos_prototipo_9.html', import.meta.url));
export const MOTOR_FIRST_LINE = 2437;
export const MOTOR_LAST_LINE = 2867;

export function loadMotor() {
  const lines = readFileSync(HTML, 'utf8').split('\n');
  const code = lines.slice(MOTOR_FIRST_LINE - 1, MOTOR_LAST_LINE).join('\n');
  if (!code.startsWith('const NATIONS') || code.includes('</script>')) {
    throw new Error('Los límites del bloque MOTOR han cambiado: revisar L2437–L2867');
  }
  // Nombres de primer nivel (const/let/function) para exponerlos fuera del contexto.
  const names = [...code.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  // Mismo realm que los tests (runInThisContext): con un contexto aparte los arrays/objetos
  // tendrían otro prototipo y assert.deepEqual estricto fallaría. La función contenedora
  // evita crear globales.
  return vm.runInThisContext(`(function () {\n${code}\nreturn { ${names.join(', ')} };\n})()`,
    { filename: 'motor-prototipo-9.js' });
}
