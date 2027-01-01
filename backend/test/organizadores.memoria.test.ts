import { contratoOrganizadores } from './contrato/organizadores.contrato';
import { crearRepositorioOrganizadoresMemoria } from '../src/auth/organizadores.repositorio';

contratoOrganizadores('memoria', fn => {
  const repo = crearRepositorioOrganizadoresMemoria();
  return fn({ repo, reabrir: () => repo });
});
