import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ClasificacionApi } from '../../../core/api/clasificacion-api';
import { FilaClasificacion } from '../../../core/models/clasificacion';

@Component({
  selector: 'app-clasificacion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './clasificacion.scss',
  template: `
    <h1>Clasificación completa</h1>

    @if (errorCarga()) {
      <p class="error" role="alert">No se pudo cargar la clasificación. Recarga la página e inténtalo de nuevo.</p>
    } @else if (cargada()) {
      @if (!filas().length) {
        <p class="mut">Sin jugadores.</p>
      } @else {
        @if (sinResultados()) {
          <p class="mut info" role="status">Todavía no hay resultados.</p>
        }
        <div class="tarjeta">
        <div class="cabecera-cols" aria-hidden="true">
          <span>Pos</span><span>Jugador</span><span>Ejército</span><span>Bando</span>
          <span>Pts</span><span>V</span><span>E</span><span>D</span><span>Dif. dados</span><span>A favor</span><span>En contra</span><span>Sec.</span><span>Coef.</span>
        </div>
        <ol class="clasif" aria-label="Clasificación del torneo">
          @for (f of filas(); track f.jugador.id) {
            <li [class.baja]="f.baja">
              <span class="pos" [class.p1]="f.posicion === 1" [class.p2]="f.posicion === 2" [class.p3]="f.posicion === 3">{{ f.posicion }}</span>
              <span class="nombre">{{ f.jugador.nombre }}@if (f.baja) {&ngsp;(baja)}</span>
              <span class="ejercito">{{ f.jugador.ejercito || '—' }}</span>
              <span class="bando" [class.aliados]="f.jugador.bando === 'Aliados'" [class.eje]="f.jugador.bando === 'Eje'">{{ f.jugador.bando || '—' }}</span>
              <b class="stat pts" data-etiqueta="Pts">{{ f.puntos }}</b>
              <span class="stat" data-etiqueta="V">{{ f.victorias }}</span>
              <span class="stat" data-etiqueta="E">{{ f.empates }}</span>
              <span class="stat" data-etiqueta="D">{{ f.derrotas }}</span>
              <span class="stat" data-etiqueta="Dif. dados">{{ f.dados.diferencia }}</span>
              <span class="stat" data-etiqueta="A favor">{{ f.dados.favor }}</span>
              <span class="stat" data-etiqueta="En contra">{{ f.dados.contra }}</span>
              <span class="stat" data-etiqueta="Sec.">{{ f.secundario }}</span>
              <span class="stat" data-etiqueta="Coef.">{{ f.coef.toFixed(2) }}</span>
            </li>
          }
        </ol>
        </div>
        <p class="mut nota info">
          Orden actual (provisional): puntos, diferencia de dados, coeficiente (suma de n.º de jugadores ÷ posición de cada rival vencido) y nombre.
          Puede cambiar cuando se cierre el desempate.
        </p>
      }
    }
  `,
})
export class ClasificacionPagina implements OnInit {
  readonly #api = inject(ClasificacionApi);

  protected readonly filas = signal<FilaClasificacion[]>([]);
  protected readonly cargada = signal(false);
  protected readonly errorCarga = signal(false);
  /** Hay jugadores pero nadie ha jugado, descansado ni puntuado todavía. */
  protected readonly sinResultados = computed(() => this.filas().every(f => f.victorias + f.empates + f.derrotas + f.descansos === 0));

  ngOnInit(): void {
    this.#api.cargar().subscribe({
      next: f => { this.filas.set(f); this.cargada.set(true); },
      error: () => this.errorCarga.set(true),
    });
  }
}
