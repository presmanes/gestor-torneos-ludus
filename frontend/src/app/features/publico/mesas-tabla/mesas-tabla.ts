import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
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
  imports: [MatTableModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './mesas-tabla.scss',
  template: `
    <div class="tabla-scroll">
      <table mat-table [dataSource]="filas()">
        <caption class="visually-hidden">Mesas de la ronda</caption>

        <ng-container matColumnDef="mesa">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Mesa</th>
          <td mat-cell *matCellDef="let f" class="num">{{ f.mesa }}</td>
        </ng-container>
        <ng-container matColumnDef="jugador1">
          <th mat-header-cell *matHeaderCellDef scope="col">Jugador 1</th>
          <td mat-cell *matCellDef="let f">{{ f.jugador1 }}</td>
        </ng-container>
        <ng-container matColumnDef="jugador2">
          <th mat-header-cell *matHeaderCellDef scope="col">Jugador 2</th>
          <td mat-cell *matCellDef="let f">{{ f.jugador2 }}</td>
        </ng-container>
        <ng-container matColumnDef="resultado">
          <th mat-header-cell *matHeaderCellDef scope="col">Resultado</th>
          <td mat-cell *matCellDef="let f"><span class="res" [class]="'res res-' + f.tipo">{{ f.resultado }}</span></td>
        </ng-container>
        <ng-container matColumnDef="dados">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Dados</th>
          <td mat-cell *matCellDef="let f" class="num">{{ f.dados }}</td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas"></tr>
      </table>
    </div>
  `,
})
export class MesasTabla {
  readonly mesas = input.required<MesaPublica[]>();
  readonly jugadores = input.required<JugadorPublico[]>();
  protected readonly columnas = ['mesa', 'jugador1', 'jugador2', 'resultado', 'dados'];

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
