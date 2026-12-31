import { contratoRepositorio } from './contrato/repositorio.contrato';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';

contratoRepositorio('memoria', fn => {
  const repo = crearRepositorioMemoria();
  return fn({ repo, reabrir: () => repo });
});
