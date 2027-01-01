import { contratoPreferencias } from './contrato/preferencias.contrato';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';

contratoPreferencias('memoria', fn => {
  const repo = crearRepositorioPreferenciasMemoria();
  return fn({ repo, reabrir: () => repo });
});
