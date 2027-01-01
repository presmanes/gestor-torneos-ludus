import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { HistoricoApi } from '../../../core/api/historico-api';
import { OpcionesNuevoTorneo } from '../../../core/models/historico';

/** Cierra con `'archivado'` o `'descartado'` si el torneo nuevo se ha preparado; `undefined` si se cancela. Se abre con `role: 'alertdialog'` y `ariaDescribedBy: 'nuevo-torneo-mensaje'`. */
export type ResultadoNuevoTorneo = 'archivado' | 'descartado';

@Component({
  selector: 'app-nuevo-torneo-dialogo',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `mat-dialog-content { min-width: min(26rem, 80vw); } p { margin: 0 0 0.5rem; } .error { color: var(--mat-sys-error, #b3261e); }`,
  template: `
    <h2 mat-dialog-title>Nuevo torneo</h2>
    <mat-dialog-content>
      <p id="nuevo-torneo-mensaje">
        Se vaciarán los jugadores y las rondas del torneo actual, y también su nombre y su fecha. Se conservan los puntos, los clubes exentos,
        el organizador, el lema y las condiciones.
      </p>
      <p>Guarda el torneo actual en el histórico antes de empezar, o descártalo si no lo quieres conservar: descartarlo no se puede deshacer.</p>
      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-stroked-button type="button" [disabled]="enviando()" (click)="empezar({ archivar: false, confirmarDescarte: true }, 'descartado')">Descartar y empezar</button>
      <button mat-flat-button type="button" [disabled]="enviando()" (click)="empezar({ archivar: true, confirmarDescarte: false }, 'archivado')">Guardar en el histórico y empezar</button>
    </mat-dialog-actions>
  `,
})
export class NuevoTorneoDialogo {
  readonly #api = inject(HistoricoApi);
  protected readonly ref = inject<MatDialogRef<NuevoTorneoDialogo, ResultadoNuevoTorneo | undefined>>(MatDialogRef);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected empezar(opciones: OpcionesNuevoTorneo, resultado: ResultadoNuevoTorneo): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    this.#api.nuevoTorneo(opciones).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) this.ref.close(resultado);
      else this.error.set(r.error);
    });
  }
}
