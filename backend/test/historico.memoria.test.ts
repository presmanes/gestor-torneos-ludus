import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { contratoHistorico } from './contrato/historico.contrato';

contratoHistorico('memoria', fn => {
  const torneo = crearRepositorioMemoria();
  const preferencias = crearRepositorioPreferenciasMemoria();
  const repo = crearRepositorioHistoricoMemoria(torneo, preferencias);
  return fn({ repo, torneo, preferencias, reabrir: () => repo });
});
