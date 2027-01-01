// Utilidades de los scripts de copia de seguridad: `pg_dump`, `pg_restore` y `psql` se ejecutan DENTRO del contenedor
// `postgres` de docker-compose (misma versión que el servidor, nada que instalar). Sirve para la base de datos local
// y para una remota (Render): el contenedor sale a Internet. Requiere `docker compose up -d` en la raíz del repositorio.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const RAIZ_REPO = fileURLToPath(new URL('../../', import.meta.url));

/** URL de la base de datos desde la variable de entorno; nunca se imprime. */
export function urlObligatoria() {
  const url = (process.env['DATABASE_URL'] ?? '').trim();
  if (url === '') {
    console.error('Falta DATABASE_URL (URL de conexión de la base de datos). Ver docs/copias-de-seguridad.md.');
    process.exit(1);
  }
  return url;
}

/** Dentro del contenedor una base local está en localhost:5432 (el puerto publicado en el equipo puede ser otro). */
export function urlParaContenedor(url) {
  const u = new URL(url);
  if (['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname)) { u.hostname = 'localhost'; u.port = '5432'; }
  return u.toString();
}

/** Quita la contraseña (y la URL completa) de cualquier texto antes de mostrarlo. */
export function sinSecretos(texto, url) {
  let salida = texto.split(url).join('<DATABASE_URL>').split(urlParaContenedor(url)).join('<DATABASE_URL>');
  const { password } = new URL(url);
  if (password) for (const p of new Set([password, decodeURIComponent(password)])) salida = salida.split(p).join('***');
  return salida;
}

/**
 * Cómo se invoca docker. Con Node de Windows lanzado desde WSL, `docker` puede no estar en el PATH de Windows: se usa
 * entonces `wsl.exe docker` (y WSLENV para reenviar la variable con la URL). `DOCKER_CMD` fuerza otro ejecutable.
 */
function invocacionDocker() {
  const indicada = (process.env['DOCKER_CMD'] ?? '').trim();
  if (indicada !== '') { const [cmd, ...previos] = indicada.split(/\s+/); return { cmd, previos, wsl: false }; }
  const sonda = spawnSync('docker', ['--version'], { stdio: 'ignore' });
  if (sonda.error?.code === 'ENOENT' && process.platform === 'win32') return { cmd: 'wsl.exe', previos: ['docker'], wsl: true };
  return { cmd: 'docker', previos: [], wsl: false };
}

/**
 * Lanza `comando` (shell) en el contenedor; dentro, la URL está en `$DATABASE_URL_CONTENEDOR`.
 * Devuelve el proceso, con stdout y stderr en `pipe` y stdin según `stdin`.
 */
export function enContenedor(url, comando, stdin = 'ignore') {
  const { cmd, previos, wsl } = invocacionDocker();
  const env = { ...process.env, DATABASE_URL_CONTENEDOR: urlParaContenedor(url) };
  if (wsl) env['WSLENV'] = [process.env['WSLENV'], 'DATABASE_URL_CONTENEDOR'].filter(Boolean).join(':');
  return spawn(cmd, [...previos, 'compose', 'exec', '-T', '-e', 'DATABASE_URL_CONTENEDOR', 'postgres', 'sh', '-c', comando], {
    cwd: RAIZ_REPO,
    env,
    stdio: [stdin, 'pipe', 'pipe'],
  });
}

/** Espera a que termine el proceso y devuelve `{ code, stderr }` (stderr ya sin secretos). */
export function terminar(hijo, url) {
  return new Promise(resolver => {
    let err = '';
    hijo.stderr.on('data', d => { err += d; });
    hijo.on('error', e => resolver({ code: 1, stderr: `No se pudo ejecutar docker: ${e.message}` }));
    hijo.on('close', code => resolver({ code: code ?? 1, stderr: sinSecretos(err, url).trim() }));
  });
}
