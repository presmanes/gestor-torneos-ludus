import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { migracionesPendientes } from '../db/migrar';
import { crearOrganizador } from './crear-organizador';
import { crearRepositorioOrganizadoresPostgres } from './organizadores.repositorio.postgres';

/** Lee una línea de la terminal; con `oculto` no muestra lo que se teclea. Exige una terminal interactiva. */
function leer(pregunta: string, oculto: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const entrada = process.stdin;
    process.stdout.write(pregunta);
    if (!oculto) {
      entrada.setEncoding('utf8');
      entrada.once('data', d => { entrada.pause(); resolve(String(d).replace(/\r?\n$/, '')); });
      entrada.resume();
      return;
    }
    let texto = '';
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding('utf8');
    const alTeclear = (tecla: string): void => {
      for (const c of tecla) {
        if (c === '\u0003') { limpiar(); reject(new Error('Cancelado.')); return; }
        if (c === '\r' || c === '\n') { limpiar(); process.stdout.write('\n'); resolve(texto); return; }
        if (c === '\u007f' || c === '\b') texto = texto.slice(0, -1);
        else texto += c;
      }
    };
    const limpiar = (): void => { entrada.off('data', alTeclear); entrada.setRawMode(false); entrada.pause(); };
    entrada.on('data', alTeclear);
  });
}

const url = process.env['DATABASE_URL'];
if (!url) {
  console.error('Falta DATABASE_URL (ver .env.example).');
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error('Este comando pide la contraseña sin mostrarla y necesita una terminal interactiva: ejecútalo en tu propia terminal.');
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
  const pendientes = await migracionesPendientes(pool, fileURLToPath(new URL('../../../db/migrations', import.meta.url)));
  if (pendientes.length > 0) throw new Error(`Faltan migraciones: ${pendientes.join(', ')}. Ejecuta \`npm run migrar\`.`);
  const usuario = await leer('Usuario: ', false);
  const contrasena = await leer('Contraseña (mínimo 8 caracteres): ', true);
  if (contrasena !== (await leer('Repite la contraseña: ', true))) throw new Error('Las contraseñas no coinciden.');
  const r = await crearOrganizador(crearRepositorioOrganizadoresPostgres(pool), usuario, contrasena);
  if (!r.ok) throw new Error(r.error);
  console.log('Cuenta de organizador guardada.');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
