import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { DatosJugadorDialogo } from './jugador-dialogo';

/**
 * Confirmación de borrado. Con rondas generadas no se puede borrar (se explica y se sugiere la baja); sin ellas, pide
 * confirmación. Se abre con `role: 'alertdialog'` y `ariaDescribedBy: 'borrar-jugador-mensaje'`.
 */
@Component({
  selector: 'app-borrar-jugador-dialogo',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './borrar-jugador-dialogo.scss',
  template: `
    <h2 mat-dialog-title>Borrar jugador</h2>
    <mat-dialog-content>
      <p id="borrar-jugador-mensaje">
        @if (hayRondas()) {
          No se puede borrar a {{ nombre }}: hay rondas generadas. Márcalo como baja.
        } @else {
          ¿Borrar a {{ nombre }}? Esta acción no se puede deshacer.
        }
      </p>
      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (hayRondas()) {
        <button mat-flat-button type="button" (click)="cerrar()">Entendido</button>
      } @else {
        <button mat-button type="button" (click)="cerrar()">Cancelar</button>
        <button mat-flat-button type="button" (click)="borrar()">Borrar</button>
      }
    </mat-dialog-actions>
  `,
})
export class BorrarJugadorDialogo {
  readonly #api = inject(JugadoresApi);
  readonly #ref = inject<MatDialogRef<BorrarJugadorDialogo, boolean | undefined>>(MatDialogRef);
  readonly #jugador = inject<DatosJugadorDialogo>(MAT_DIALOG_DATA).jugador!;

  protected readonly nombre = this.#jugador.nombre;
  // Mientras se consulta se asume «con rondas»: nunca se ofrece borrar sin haberlo comprobado.
  protected readonly hayRondas = toSignal(this.#api.hayRondas().pipe(catchError(() => of(true))), { initialValue: true });
  protected readonly error = signal('');

  protected borrar(): void {
    this.#api.borrar(this.#jugador.id).subscribe(r => {
      if (r.ok) this.#ref.close(true);
      else this.error.set(r.error);
    });
  }

  protected cerrar(): void {
    this.#ref.close();
  }
}
