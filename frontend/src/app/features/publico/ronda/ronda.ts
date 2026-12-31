import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatAnchor } from '@angular/material/button';
import { catchError, map, of } from 'rxjs';
import { TorneoApi } from '../../../core/api/torneo-api';
import { MesasTabla } from '../mesas-tabla/mesas-tabla';

@Component({
  selector: 'app-ronda',
  imports: [RouterLink, MatAnchor, MesasTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ronda.scss',
  template: `
    @let e = estado();
    @let r = ronda();
    @if (e === undefined) {
      <p role="status">Cargando…</p>
    } @else if (!e.ok) {
      <h1>Ronda {{ n() }}</h1>
      <p role="alert">No se han podido cargar los datos del torneo. Inténtalo de nuevo más tarde.</p>
    } @else if (!r) {
      <h1>Ronda no encontrada</h1>
      <p role="alert">La ronda «{{ n() }}» no existe.</p>
      <a mat-stroked-button routerLink="/">Volver a la clasificación</a>
    } @else {
      <h1>Ronda {{ r.numero }}</h1>
      <app-mesas-tabla [mesas]="r.mesas" [jugadores]="e.datos.jugadores" />
      <nav aria-label="Navegación entre rondas">
        @if (hayAnterior()) {
          <a mat-stroked-button [routerLink]="['/rondas', r.numero - 1]">← Ronda anterior</a>
        }
        @if (haySiguiente()) {
          <a mat-stroked-button [routerLink]="['/rondas', r.numero + 1]">Ronda siguiente →</a>
        }
        <a mat-button routerLink="/">Clasificación</a>
      </nav>
    }
  `,
})
export class Ronda {
  /** Parámetro `:n` de la ruta (enlazado con withComponentInputBinding). */
  readonly n = input.required<string>();

  protected readonly estado = toSignal(
    inject(TorneoApi).torneoActivo().pipe(
      map(datos => ({ ok: true as const, datos })),
      catchError(() => of({ ok: false as const })),
    ),
  );

  protected readonly ronda = computed(() => {
    const e = this.estado();
    const n = this.n();
    if (!e?.ok || !/^\d+$/.test(n)) return undefined;
    return e.datos.rondas.find(r => r.numero === Number(n));
  });

  protected readonly hayAnterior = computed(() => this.#existe(-1));
  protected readonly haySiguiente = computed(() => this.#existe(1));

  #existe(delta: number): boolean {
    const e = this.estado(), r = this.ronda();
    return !!e?.ok && !!r && e.datos.rondas.some(x => x.numero === r.numero + delta);
  }
}
