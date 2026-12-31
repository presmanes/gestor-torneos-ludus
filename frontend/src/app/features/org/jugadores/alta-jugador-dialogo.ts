import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { EJERCITOS } from '../../../core/models/ejercitos';
import { JugadorOrg } from '../../../core/models/jugador-org';

/**
 * Diálogo de alta de jugador. Para añadir un campo: ampliar `AltaJugador` (core/models), añadir su control a `form` y su
 * `<mat-form-field>` a la plantilla, y una columna en la tabla de la página.
 */
@Component({
  selector: 'app-alta-jugador-dialogo',
  imports: [ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, MatFormFieldModule, MatInput, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './alta-jugador-dialogo.scss',
  template: `
    <h2 mat-dialog-title>Añadir jugador</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content>
        <mat-form-field>
          <mat-label>Nombre</mat-label>
          <input matInput name="nombre" formControlName="nombre" autocomplete="off" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Club</mat-label>
          <input matInput name="club" formControlName="club" autocomplete="off" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Ejército</mat-label>
          <select matNativeControl name="ejercito" formControlName="ejercito">
            <option value="">Sin ejército</option>
            @for (e of ejercitos; track e.nombre) {
              <option [value]="e.nombre">{{ e.nombre }} ({{ e.bando }})</option>
            }
          </select>
        </mat-form-field>
        @if (error(); as e) {
          <p class="error" role="alert">{{ e }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="cancelar()">Cancelar</button>
        <button mat-flat-button type="submit">Añadir</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class AltaJugadorDialogo {
  readonly #api = inject(JugadoresApi);
  readonly #ref = inject<MatDialogRef<AltaJugadorDialogo, JugadorOrg | undefined>>(MatDialogRef);

  protected readonly ejercitos = EJERCITOS;
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true }),
    club: new FormControl('', { nonNullable: true }),
    ejercito: new FormControl('', { nonNullable: true }),
  });

  protected guardar(): void {
    this.#api.alta(this.form.getRawValue()).subscribe(r => {
      if (r.ok) this.#ref.close(r.jugador);
      else this.error.set(r.error);
    });
  }

  protected cancelar(): void {
    this.#ref.close();
  }
}
