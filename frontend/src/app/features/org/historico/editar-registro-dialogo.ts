import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { HistoricoApi } from '../../../core/api/historico-api';
import { ResumenRegistro } from '../../../core/models/historico';

export interface DatosEditarRegistro { registro: ResumenRegistro }

/** Solo se pueden cambiar el nombre y la fecha; el año se recalcula en el servidor. Cierra con el resumen actualizado. */
@Component({
  selector: 'app-editar-registro-dialogo',
  imports: [ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, MatFormFieldModule, MatInput, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `mat-dialog-content { display: flex; flex-direction: column; min-width: min(24rem, 80vw); } .error { margin: 0; color: var(--mat-sys-error, #b3261e); }`,
  template: `
    <h2 mat-dialog-title>Editar registro</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content>
        <mat-form-field>
          <mat-label>Nombre</mat-label>
          <input matInput name="nombre" formControlName="nombre" autocomplete="off" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Fecha</mat-label>
          <input matInput type="date" name="fecha" formControlName="fecha" />
        </mat-form-field>
        @if (error(); as e) {
          <p class="error" role="alert">{{ e }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="ref.close()">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class EditarRegistroDialogo {
  readonly #api = inject(HistoricoApi);
  protected readonly ref = inject<MatDialogRef<EditarRegistroDialogo, ResumenRegistro | undefined>>(MatDialogRef);
  readonly #registro = inject<DatosEditarRegistro>(MAT_DIALOG_DATA).registro;

  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.#registro.nombre, { nonNullable: true }),
    fecha: new FormControl(this.#registro.fecha, { nonNullable: true }),
  });

  protected guardar(): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    this.#api.editar(this.#registro.id, this.form.getRawValue()).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) this.ref.close(r.valor);
      else this.error.set(r.error);
    });
  }
}
