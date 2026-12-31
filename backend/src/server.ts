import { crearApp } from './app';
import { crearRepositorioMemoria } from './jugadores/jugadores.repositorio';

const puerto = Number(process.env['PORT'] ?? 3000);
crearApp({ repositorio: crearRepositorioMemoria() }).listen(puerto, () => {
  console.log(`API escuchando en el puerto ${puerto}`);
});
