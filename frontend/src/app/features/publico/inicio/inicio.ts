import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatAnchor } from '@angular/material/button';
import { catchError, map, of } from 'rxjs';
import { TorneoApi } from '../../../core/api/torneo-api';
import { ClasificacionTabla } from '../clasificacion-tabla/clasificacion-tabla';
import { MesasTabla } from '../mesas-tabla/mesas-tabla';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, MatAnchor, ClasificacionTabla, MesasTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './inicio.scss',
  template: `
    <h1>Torneo activo</h1>
    @let e = estado();
    @if (e === undefined) {
      <p role="status">Cargando…</p>
    } @else if (!e.ok) {
      <p role="alert">No se han podido cargar los datos del torneo. Inténtalo de nuevo más tarde.</p>
    } @else {
      @let d = e.datos;
      <p class="resumen">
        <strong>{{ d.torneo.nombre }}</strong> · {{ fecha() }} · Ronda {{ d.torneo.rondaActual }} de {{ d.torneo.totalRondas }}
      </p>

      @if (d.rondas.length) {
        <nav aria-label="Rondas">
          @for (r of d.rondas; track r.numero) {
            <a mat-stroked-button [routerLink]="['/rondas', r.numero]">Ronda {{ r.numero }}</a>
          }
        </nav>
      }

      @if (rondaActual(); as r) {
        <h2>Emparejamientos de la ronda {{ r.numero }}</h2>
        <app-mesas-tabla [mesas]="r.mesas" [jugadores]="d.jugadores" />
        <p><a [routerLink]="['/rondas', r.numero]">Ver la ronda {{ r.numero }} en su propia página</a></p>
      } @else {
        <p>Todavía no se ha generado ninguna ronda.</p>
      }

      <h2>Clasificación</h2>
      <app-clasificacion-tabla [filas]="d.clasificacion" />
    }
  `,
})
export class Inicio {
  protected readonly estado = toSignal(
    inject(TorneoApi).torneoActivo().pipe(
      map(datos => ({ ok: true as const, datos })),
      catchError(() => of({ ok: false as const })),
    ),
  );

  protected readonly rondaActual = computed(() => {
    const e = this.estado();
    if (!e?.ok) return undefined;
    return e.datos.rondas.find(r => r.numero === e.datos.torneo.rondaActual);
  });

  protected readonly fecha = computed(() => {
    const e = this.estado();
    if (!e?.ok) return '';
    return new Date(`${e.datos.torneo.fecha}T00:00:00`)
      .toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  });
}
