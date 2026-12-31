import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { ResultadoImportacion } from '../../../core/models/jugador-org';

const MAX_BYTES = 100 * 1024;

type Exito = Extract<ResultadoImportacion, { ok: true }>;

const leerTexto = (f: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result ?? ''));
    lector.onerror = () => reject(lector.error);
    lector.readAsText(f);
  });

@Component({
  selector: 'app-importar-csv-dialogo',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './importar-csv-dialogo.scss',
  template: `
    <h2 mat-dialog-title>Importar jugadores desde CSV</h2>
    <mat-dialog-content>
      <p class="ayuda">Cabeceras reconocidas: Nombre, Club y Ejército (o Nacionalidad). Los jugadores que ya existen se rechazan y no se modifican.</p>
      <label for="importar-csv-fichero">Fichero CSV</label>
      <input id="importar-csv-fichero" type="file" accept=".csv,text/csv" (change)="elegir($event)" />

      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }

      @if (resultado(); as r) {
        <div class="resultado">
          <p>Añadidos: {{ r.anadidos }}</p>
          @if (r.omitidas) { <p>Filas sin nombre omitidas: {{ r.omitidas }}</p> }
          @if (r.sinReconocer.length) { <p>Ejército no reconocido: {{ r.sinReconocer.join(', ') }}</p> }
          @if (r.rechazadas.length) {
            <p>Filas rechazadas:</p>
            <ul class="rechazadas">
              @for (x of r.rechazadas; track x.fila) {
                <li>Fila {{ x.fila }} · {{ x.nombre }}: {{ x.motivo }}</li>
              }
            </ul>
          }
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (resultado()) {
        <button mat-flat-button type="button" (click)="cerrar()">Cerrar</button>
      } @else {
        <button mat-button type="button" (click)="cancelar()">Cancelar</button>
        <button mat-flat-button type="button" (click)="importar()">Importar</button>
      }
    </mat-dialog-actions>
  `,
})
export class ImportarCsvDialogo {
  readonly #api = inject(JugadoresApi);
  readonly #ref = inject<MatDialogRef<ImportarCsvDialogo, boolean | undefined>>(MatDialogRef);

  protected readonly fichero = signal<File | null>(null);
  protected readonly error = signal('');
  protected readonly resultado = signal<Exito | null>(null);

  protected elegir(e: Event): void {
    this.fichero.set((e.target as HTMLInputElement).files?.[0] ?? null);
    this.error.set('');
  }

  protected async importar(): Promise<void> {
    const f = this.fichero();
    if (!f) return this.error.set('Selecciona un fichero CSV.');
    if (!/\.csv$/i.test(f.name)) return this.error.set('El fichero debe ser un .csv.');
    if (f.size > MAX_BYTES) return this.error.set('El fichero es demasiado grande (máximo 100 KB).');
    const texto = await leerTexto(f);
    this.#api.importarCsv(texto).subscribe(r => {
      if (r.ok) { this.error.set(''); this.resultado.set(r); } else this.error.set(r.error);
    });
  }

  protected cerrar(): void {
    this.#ref.close((this.resultado()?.anadidos ?? 0) > 0 ? true : undefined);
  }

  protected cancelar(): void {
    this.#ref.close();
  }
}
