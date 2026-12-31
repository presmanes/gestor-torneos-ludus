import { Pool } from 'pg';
import { crearApp } from './app';
import { crearRepositorioMemoria, type RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearRepositorioPostgres } from './jugadores/jugadores.repositorio.postgres';

const puerto = Number(process.env['PORT'] ?? 3000);

// Con DATABASE_URL se usa PostgreSQL (el esquema se crea con `npm run migrar`); sin ella, memoria: los datos se pierden al parar.
const url = process.env['DATABASE_URL'];
let repositorio: RepositorioTorneo;
if (url) {
  repositorio = crearRepositorioPostgres(new Pool({ connectionString: url }));
  console.log('Repositorio: PostgreSQL.');
} else {
  repositorio = crearRepositorioMemoria();
  console.warn('AVISO: sin DATABASE_URL se usa el repositorio EN MEMORIA; los datos se pierden al parar el servidor.');
}

crearApp({ repositorio }).listen(puerto, () => {
  console.log(`API escuchando en el puerto ${puerto}`);
});
