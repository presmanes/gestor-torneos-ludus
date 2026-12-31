import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { FilaClasificacion } from '../../../core/models/torneo-publico';

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 });

@Component({
  selector: 'app-clasificacion-tabla',
  imports: [MatTableModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './clasificacion-tabla.scss',
  template: `
    <div class="tabla-scroll">
      <table mat-table [dataSource]="filas()">
        <caption class="visually-hidden">Clasificación del torneo</caption>

        <ng-container matColumnDef="posicion">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Pos.</th>
          <td mat-cell *matCellDef="let f" class="num">{{ f.posicion }}</td>
        </ng-container>
        <ng-container matColumnDef="nombre">
          <th mat-header-cell *matHeaderCellDef scope="col">Jugador</th>
          <td mat-cell *matCellDef="let f">{{ f.nombre }}</td>
        </ng-container>
        <ng-container matColumnDef="club">
          <th mat-header-cell *matHeaderCellDef scope="col">Club</th>
          <td mat-cell *matCellDef="let f">{{ f.club }}</td>
        </ng-container>
        <ng-container matColumnDef="ejercito">
          <th mat-header-cell *matHeaderCellDef scope="col">Ejército</th>
          <td mat-cell *matCellDef="let f">{{ f.ejercito }}@if (f.bando) { <span class="bando" [class.bando-aliados]="f.bando === 'Aliados'" [class.bando-eje]="f.bando === 'Eje'">{{ f.bando }}</span> }</td>
        </ng-container>
        <ng-container matColumnDef="puntos">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Puntos</th>
          <td mat-cell *matCellDef="let f" class="num">{{ f.puntos }}</td>
        </ng-container>
        <ng-container matColumnDef="ved">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">V-E-D</th>
          <td mat-cell *matCellDef="let f" class="num">{{ f.victorias }}-{{ f.empates }}-{{ f.derrotas }}</td>
        </ng-container>
        <ng-container matColumnDef="dif">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Dif. dados</th>
          <td mat-cell *matCellDef="let f" class="num">{{ dif(f.difDados) }}</td>
        </ng-container>
        <ng-container matColumnDef="coef">
          <th mat-header-cell *matHeaderCellDef scope="col" class="num">Coef.</th>
          <td mat-cell *matCellDef="let f" class="num">{{ coef(f.coef) }}</td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas"
            [class.podio-1]="fila.posicion === 1" [class.podio-2]="fila.posicion === 2" [class.podio-3]="fila.posicion === 3"></tr>
      </table>
    </div>
  `,
})
export class ClasificacionTabla {
  readonly filas = input.required<FilaClasificacion[]>();
  protected readonly columnas = ['posicion', 'nombre', 'club', 'ejercito', 'puntos', 'ved', 'dif', 'coef'];

  protected dif(n: number): string {
    return n > 0 ? `+${n}` : String(n);
  }

  protected coef(n: number): string {
    return numero.format(n);
  }
}
