import { ChangeDetectionStrategy, ChangeDetectorRef, Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PremiosApi } from '../../../core/api/premios-api';
import { PlanDiplomas } from '../../../core/models/diplomas';
import { Preferencias } from '../../../core/models/preferencias';
import { MOTIVOS } from './motivos';

interface Datos { plan: PlanDiplomas; prefs: Preferencias }

/** `2027-03-06` → `06/03/2027` (sin pasar por `Date`: evita desfases de zona horaria). */
const fechaEs = (iso: string): string => iso.split('-').reverse().join('/');

/** Un nombre más largo que esto baja el tamaño de letra para no salirse del diploma. */
const NOMBRE_LARGO = 28;

/**
 * Diplomas: un diploma por premio con ganador, en A4 horizontal. Quién recibe cada uno lo decide el servidor (`diplomaPlan` del
 * motor); aquí solo se maqueta. Diseño propio en CSS: sin imágenes de fondo ni banderas (licencias sin aclarar). Lo que no se
 * imprime (botones, avisos) lleva la clase `noprint`.
 */
@Component({
  selector: 'app-diplomas',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diplomas.scss',
  template: `
    <h1 class="noprint">Diplomas</h1>

    <div class="barra noprint">
      <button mat-flat-button type="button" [disabled]="!cantidad()" (click)="imprimirTodos()">Imprimir todos ({{ cantidad() }})</button>
      <span class="mut">Un diploma por cada premio con ganador, en una hoja A4 horizontal. Para un PDF, elige «Guardar como PDF» en la ventana de impresión. Organizador y fecha se cambian en Preferencias.</span>
    </div>

    @if (errorCarga()) {
      <p class="error noprint" role="alert">No se pudieron cargar los diplomas. Recarga la página e inténtalo de nuevo.</p>
    }

    @if (datos(); as d) {
      @if (d.plan.sinGanador.length) {
        <p class="aviso info noprint">Sin ganador, no se genera diploma: {{ d.plan.sinGanador.join(' · ') }}.</p>
      }
      @if (!d.plan.diplomas.length) {
        <p class="aviso info noprint">Todavía no hay premios con ganador: juega alguna ronda o teclea las votaciones y activa los premios en Final, y los diplomas aparecerán aquí.</p>
      }

      @for (x of d.plan.diplomas; track $index) {
        <div class="fila noprint">
          <b>{{ x.titulo }}</b>
          <span class="mut">{{ x.nombre }}</span>
          <button mat-stroked-button type="button" class="solo" (click)="imprimirUno($index)">Imprimir solo este</button>
        </div>
        <article class="diploma" [class.omitir]="uno() !== null && uno() !== $index" [attr.aria-label]="'Diploma: ' + x.titulo + ', ' + x.nombre">
          <div class="marco">
            <img src="logo-ludus.png" alt="" width="64" height="64" />
            <p class="kicker">DIPLOMA</p>
            <h2>{{ x.titulo }}</h2>
            <p class="se-otorga">Se otorga a</p>
            <p class="nombre" [class.largo]="x.nombre.length > nombreLargo">{{ x.nombre }}</p>
            <p class="motivo">{{ motivo(x.id) }}</p>
            <footer>{{ pie() }}</footer>
          </div>
        </article>
      }
    }
  `,
})
export class DiplomasPagina implements OnInit {
  readonly #premios = inject(PremiosApi);
  readonly #prefs = inject(PreferenciasApi);
  readonly #cdr = inject(ChangeDetectorRef);

  protected readonly nombreLargo = NOMBRE_LARGO;
  protected readonly datos = signal<Datos | null>(null);
  protected readonly errorCarga = signal(false);
  /** Posición del único diploma que se imprime («Imprimir solo este»); `null` = se imprimen todos. */
  protected readonly uno = signal<number | null>(null);

  protected readonly cantidad = computed(() => this.datos()?.plan.diplomas.length ?? 0);
  /** Pie de cada diploma: torneo, organizador y fecha, sin separadores vacíos. */
  protected readonly pie = computed(() => {
    const p = this.datos()?.prefs;
    return [p?.nombre, p?.hoja.organizador, p?.fecha ? fechaEs(p.fecha) : ''].filter(x => !!x).join(' · ');
  });

  ngOnInit(): void {
    // Con datos a medias saldrían diplomas sin organizador ni fecha: mejor ninguno.
    forkJoin({ plan: this.#premios.diplomas(), prefs: this.#prefs.cargar() }).subscribe({
      next: d => this.datos.set(d),
      error: () => this.errorCarga.set(true),
    });
  }

  protected motivo(id: string): string {
    return MOTIVOS[id] ?? '';
  }

  protected imprimirTodos(): void {
    this.uno.set(null);
    window.print();
  }

  /** Oculta los demás diplomas (solo al imprimir), imprime y los restaura al terminar (`afterprint`). */
  protected imprimirUno(i: number): void {
    this.uno.set(i);
    this.#cdr.detectChanges();
    window.print();
  }

  @HostListener('window:afterprint')
  protected alTerminarDeImprimir(): void {
    this.uno.set(null);
  }
}
