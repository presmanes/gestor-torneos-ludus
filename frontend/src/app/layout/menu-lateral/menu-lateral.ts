import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatDivider } from '@angular/material/divider';
import { MatListItem, MatListItemIcon, MatNavList } from '@angular/material/list';
import { catchError, map, of } from 'rxjs';
import { TorneoApi } from '../../core/api/torneo-api';
import { ICONOS, NombreIcono } from './iconos';

interface Opcion {
  texto: string;
  ruta: string;
  icono: NombreIcono;
}

const PUBLICAS: Opcion[] = [
  { texto: 'Clasificación', ruta: '/', icono: 'clasificacion' },
  { texto: 'Cartel del torneo', ruta: '/cartel', icono: 'cartel' },
  { texto: 'Escenarios', ruta: '/escenarios', icono: 'escenarios' },
  { texto: 'Ayuda', ruta: '/ayuda', icono: 'ayuda' },
];

const ORGANIZADOR: Opcion[] = [
  { texto: 'Acceso de organizador', ruta: '/org', icono: 'organizador' },
  { texto: 'Jugadores', ruta: '/org/jugadores', icono: 'jugadores' },
  { texto: 'Rondas', ruta: '/org/rondas', icono: 'ronda' },
  { texto: 'Clasificación completa', ruta: '/org/clasificacion', icono: 'clasificacion' },
  { texto: 'Estadísticas de inicio', ruta: '/org/estadisticas', icono: 'estadisticas' },
  { texto: 'Hoja de inicio', ruta: '/org/hoja-inicio', icono: 'hoja' },
  { texto: 'Final', ruta: '/org/final', icono: 'final' },
  { texto: 'Diplomas', ruta: '/org/diplomas', icono: 'diplomas' },
  { texto: 'Sorteo de premios', ruta: '/org/premios', icono: 'premios' },
  { texto: 'Histórico', ruta: '/org/historico', icono: 'historico' },
  { texto: 'Preferencias', ruta: '/org/preferencias', icono: 'preferencias' },
];

@Component({
  selector: 'app-menu-lateral',
  imports: [RouterLink, RouterLinkActive, MatNavList, MatListItem, MatListItemIcon, MatDivider, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './menu-lateral.scss',
  template: `
    <ng-template #enlace let-texto="texto" let-ruta="ruta" let-icono="icono">
      <a mat-list-item [routerLink]="ruta" routerLinkActive="activo" ariaCurrentWhenActive="page"
         [routerLinkActiveOptions]="{ exact: true }" (click)="navegado.emit()">
        <svg matListItemIcon viewBox="0 0 24 24" width="24" height="24" fill="currentColor"
             fill-rule="evenodd" aria-hidden="true" focusable="false"><path [attr.d]="icono" /></svg>
        {{ texto }}
      </a>
    </ng-template>

    <nav aria-label="Menú principal">
      <mat-nav-list>
        @for (o of publicas; track o.ruta) {
          <ng-container *ngTemplateOutlet="enlace; context: { texto: o.texto, ruta: o.ruta, icono: iconos[o.icono] }" />
        }

        @if (rondas().length) {
          <h2 class="grupo">Rondas</h2>
          @for (n of rondas(); track n) {
            <ng-container *ngTemplateOutlet="enlace; context: { texto: 'Ronda ' + n, ruta: ['/rondas', n], icono: iconos.ronda }" />
          }
        }

        <mat-divider />
        <h2 class="grupo">Organizador</h2>
        @for (o of organizador; track o.ruta) {
          <ng-container *ngTemplateOutlet="enlace; context: { texto: o.texto, ruta: o.ruta, icono: iconos[o.icono] }" />
        }
      </mat-nav-list>
    </nav>
  `,
})
export class MenuLateral {
  /** Se emite al pulsar cualquier enlace (en móvil, para cerrar el cajón). */
  readonly navegado = output<void>();

  protected readonly publicas = PUBLICAS;
  protected readonly organizador = ORGANIZADOR;
  protected readonly iconos = ICONOS;

  protected readonly rondas = toSignal(
    inject(TorneoApi).torneoActivo().pipe(
      map(d => d.rondas.map(r => r.numero)),
      catchError(() => of([] as number[])),
    ),
    { initialValue: [] as number[] },
  );
}
