import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FilaClasificacion } from '../../../core/models/torneo-publico';

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 });

@Component({
  selector: 'app-clasificacion-tabla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './clasificacion-tabla.scss',
  template: `
    <div class="tarjeta">
      <div class="cabecera-cols" aria-hidden="true">
        <span>Pos.</span><span>Jugador</span><span>Club</span><span>Ejército</span>
        <span>Puntos</span><span>V-E-D</span><span>Dif. dados</span><span>Coef.</span>
      </div>
      <ol class="clasif-publica" aria-label="Clasificación del torneo">
        @for (f of filas(); track f.nombre) {
          <li [class.podio-1]="f.posicion === 1" [class.podio-2]="f.posicion === 2" [class.podio-3]="f.posicion === 3">
            <span class="pos" data-etiqueta="Pos.">{{ f.posicion }}</span>
            <span class="nombre" data-etiqueta="Jugador">{{ f.nombre }}</span>
            <span class="club" data-etiqueta="Club">{{ f.club }}</span>
            <span class="ejercito" data-etiqueta="Ejército">{{ f.ejercito }}@if (f.bando) { <span class="bando" [class.bando-aliados]="f.bando === 'Aliados'" [class.bando-eje]="f.bando === 'Eje'">{{ f.bando }}</span> }</span>
            <b class="stat pts" data-etiqueta="Puntos">{{ f.puntos }}</b>
            <span class="stat" data-etiqueta="V-E-D">{{ f.victorias }}-{{ f.empates }}-{{ f.derrotas }}</span>
            <span class="stat" data-etiqueta="Dif. dados">{{ dif(f.difDados) }}</span>
            <span class="stat" data-etiqueta="Coef.">{{ coef(f.coef) }}</span>
          </li>
        }
      </ol>
    </div>
  `,
})
export class ClasificacionTabla {
  readonly filas = input.required<FilaClasificacion[]>();

  protected dif(n: number): string {
    return n > 0 ? `+${n}` : String(n);
  }

  protected coef(n: number): string {
    return numero.format(n);
  }
}
