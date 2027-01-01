import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JugadorPublico, MesaPublica } from '../../../core/models/torneo-publico';

interface FilaMesa {
  mesa: number;
  jugador1: string;
  jugador2: string;
  resultado: string;
  tipo: 'victoria' | 'empate' | 'pendiente' | 'descanso';
  dados: string;
}

const VACIO = '—';

@Component({
  selector: 'app-mesas-tabla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './mesas-tabla.scss',
  template: `
    <div class="tarjeta">
      <ol class="mesas-publicas" aria-label="Mesas de la ronda">
        @for (f of filas(); track f.mesa) {
          <li [class.descanso]="f.tipo === 'descanso'">
            <span class="mesa">{{ f.mesa }}</span>
            <span class="jugador">{{ f.jugador1 }}</span>
            <span class="jugador contra">{{ f.jugador2 }}</span>
            <span class="resultado" data-etiqueta="Resultado"><span class="res" [class]="'res res-' + f.tipo">{{ f.resultado }}</span></span>
            <span class="dados" data-etiqueta="Dados">{{ f.dados }}</span>
          </li>
        }
      </ol>
    </div>
  `,
})
export class MesasTabla {
  readonly mesas = input.required<MesaPublica[]>();
  readonly jugadores = input.required<JugadorPublico[]>();

  protected readonly filas = computed<FilaMesa[]>(() => {
    const nombre = new Map(this.jugadores().map(j => [j.id, j.nombre]));
    const n = (id: string): string => nombre.get(id) ?? id;
    return this.mesas().map((m, i) => {
      if (m.jugadorB === null) return { mesa: i + 1, jugador1: n(m.jugadorA), jugador2: VACIO, resultado: 'Descansa', tipo: 'descanso', dados: VACIO };
      const resultado = m.resultado === 'A' ? `Victoria de ${n(m.jugadorA)}`
        : m.resultado === 'B' ? `Victoria de ${n(m.jugadorB)}`
        : m.resultado === 'E' ? 'Empate' : 'Pendiente';
      const tipo = m.resultado === 'A' || m.resultado === 'B' ? 'victoria' : m.resultado === 'E' ? 'empate' : 'pendiente';
      const dados = m.dadosA !== undefined && m.dadosB !== undefined ? `${m.dadosA} – ${m.dadosB}` : VACIO;
      return { mesa: i + 1, jugador1: n(m.jugadorA), jugador2: n(m.jugadorB), resultado, tipo, dados };
    });
  });
}
