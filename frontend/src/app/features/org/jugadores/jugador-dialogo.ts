import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { EJERCITOS } from '../../../core/models/ejercitos';
import { JugadorOrg } from '../../../core/models/jugador-org';

/** Con `data.jugador` el diálogo edita ese jugador; sin datos, da de alta uno nuevo. */
export interface DatosJugadorDialogo {
  jugador?: JugadorOrg;
}

/**
 * Diálogo de alta y edición de jugador. Para añadir un campo: ampliar `AltaJugador` (core/models), añadir su control a `form` y su
 * `<mat-form-field>` a la plantilla, y una columna en la tabla de la página.
 */
@Component({
  selector: 'app-jugador-dialogo',
  imports: [ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, MatFormFieldModule, MatInput, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './jugador-dialogo.scss',
  template: `
    <h2 mat-dialog-title>{{ jugador ? 'Editar jugador' : 'Añadir jugador' }}</h2>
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
        <button mat-flat-button type="submit">{{ jugador ? 'Guardar' : 'Añadir' }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JugadorDialogo {
  readonly #api = inject(JugadoresApi);
  readonly #ref = inject<MatDialogRef<JugadorDialogo, JugadorOrg | undefined>>(MatDialogRef);

  protected readonly jugador = inject<DatosJugadorDialogo | null>(MAT_DIALOG_DATA, { optional: true })?.jugador;
  protected readonly ejercitos = EJERCITOS;
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.jugador?.nombre ?? '', { nonNullable: true }),
    club: new FormControl(this.jugador?.club ?? '', { nonNullable: true }),
    ejercito: new FormControl(this.jugador?.ejercito ?? '', { nonNullable: true }),
  });

  protected guardar(): void {
    const datos = this.form.getRawValue();
    const peticion = this.jugador ? this.#api.editar(this.jugador.id, datos) : this.#api.alta(datos);
    peticion.subscribe(r => {
      if (r.ok) this.#ref.close(r.jugador);
      else this.error.set(r.error);
    });
  }

  protected cancelar(): void {
    this.#ref.close();
  }
}
