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
          <p class="mut" role="status">Todavía no hay resultados.</p>
        }
        <div class="tabla-scroll">
          <table>
            <caption class="visually-hidden">Clasificación del torneo</caption>
            <thead>
              <tr>
                <th scope="col">Pos</th><th scope="col">Jugador</th><th scope="col">Ejército</th><th scope="col">Bando</th>
                <th scope="col">Pts</th><th scope="col">V</th><th scope="col">E</th><th scope="col">D</th>
                <th scope="col">Dif. dados</th><th scope="col">A favor</th><th scope="col">En contra</th><th scope="col">Sec.</th><th scope="col">Coef.</th>
              </tr>
            </thead>
            <tbody>
              @for (f of filas(); track f.jugador.id) {
                <tr [class.baja]="f.baja">
                  <td>{{ f.posicion }}</td>
                  <td>{{ f.jugador.nombre }}@if (f.baja) {&ngsp;(baja)}</td>
                  <td>{{ f.jugador.ejercito || '—' }}</td>
                  <td>{{ f.jugador.bando || '—' }}</td>
                  <td><b>{{ f.puntos }}</b></td>
                  <td>{{ f.victorias }}</td>
                  <td>{{ f.empates }}</td>
                  <td>{{ f.derrotas }}</td>
                  <td>{{ f.dados.diferencia }}</td>
                  <td>{{ f.dados.favor }}</td>
                  <td>{{ f.dados.contra }}</td>
                  <td>{{ f.secundario }}</td>
                  <td>{{ f.coef.toFixed(2) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="mut nota">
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
