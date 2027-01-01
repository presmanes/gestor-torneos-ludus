import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Avisos } from './avisos';

/** Avisos de error globales, en una esquina. Cada uno es un `role="alert"`; se pausa al enfocar o pasar el ratón. */
@Component({
  selector: 'app-avisos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './avisos-lista.scss',
  template: `
    <div class="avisos">
      @for (a of avisos.lista(); track a.id) {
        <div class="aviso" role="alert"
             (mouseenter)="avisos.pausar(a.id)" (mouseleave)="avisos.reanudar(a.id)"
             (focusin)="avisos.pausar(a.id)" (focusout)="avisos.reanudar(a.id)">
          <span>{{ a.texto }}</span>
          <button type="button" aria-label="Cerrar aviso" (click)="avisos.cerrar(a.id)">Cerrar</button>
        </div>
      }
    </div>
  `,
})
export class AvisosLista {
  protected readonly avisos = inject(Avisos);
}
