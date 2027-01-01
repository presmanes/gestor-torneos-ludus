import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { Sesion } from '../../../core/auth/sesion';
import { NuevoTorneoDialogo, ResultadoNuevoTorneo } from './nuevo-torneo-dialogo';

@Component({
  selector: 'app-org-inicio',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Zona de organizador</h1>
    <div class="caja">
      @if (sesion.usuario(); as usuario) {
        <p>Sesión iniciada como {{ usuario }}.</p>
      }
      @if (aviso()) {
        <p role="status">{{ aviso() }}</p>
      }
      <button mat-stroked-button type="button" aria-haspopup="dialog" (click)="nuevoTorneo()">Nuevo torneo</button>
    </div>
  `,
})
export class OrgInicio {
  protected readonly sesion = inject(Sesion);
  readonly #dialogo = inject(MatDialog);
  protected readonly aviso = signal('');

  protected nuevoTorneo(): void {
    this.aviso.set('');
    this.#dialogo.open<NuevoTorneoDialogo, undefined, ResultadoNuevoTorneo | undefined>(NuevoTorneoDialogo, { role: 'alertdialog', ariaDescribedBy: 'nuevo-torneo-mensaje' })
      .beforeClosed().subscribe(r => {
        if (r) this.aviso.set(r === 'archivado' ? 'Torneo archivado en el histórico y torneo nuevo preparado.' : 'Torneo anterior descartado y torneo nuevo preparado.');
      });
  }
}
