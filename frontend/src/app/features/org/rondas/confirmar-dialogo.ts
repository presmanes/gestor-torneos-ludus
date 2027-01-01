import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';

export interface DatosConfirmacion { titulo: string; mensaje: string; confirmar: string }

/** Confirmación genérica. Cierra con `true` si se confirma; `undefined` si se cancela. Se abre con `role: 'alertdialog'` y `ariaDescribedBy: 'confirmar-mensaje'`. */
@Component({
  selector: 'app-confirmar-dialogo',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `mat-dialog-content { min-width: min(24rem, 80vw); } #confirmar-mensaje { margin: 0 0 0.5rem; }`,
  template: `
    <h2 mat-dialog-title>{{ datos.titulo }}</h2>
    <mat-dialog-content><p id="confirmar-mensaje">{{ datos.mensaje }}</p></mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" (click)="ref.close(true)">{{ datos.confirmar }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmarDialogo {
  protected readonly datos = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ConfirmarDialogo, boolean | undefined>>(MatDialogRef);
}
