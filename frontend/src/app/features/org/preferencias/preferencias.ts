import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { catchError, of } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { LIMITES_PREFERENCIAS as L, Preferencias } from '../../../core/models/preferencias';

/** Parte un texto por un separador, recorta cada trozo y descarta los vacíos. */
const partir = (texto: string, separador: string | RegExp): string[] => texto.split(separador).map(s => s.trim()).filter(Boolean);
const unido = (a: readonly string[], separador: string): string => a.join(separador);

const punto: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v: unknown = c.value;
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= L.puntosMax ? null : { punto: true };
};
const rondas: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v: unknown = c.value;
  return typeof v === 'number' && Number.isInteger(v) && v >= L.rondasMin && v <= L.rondasMax ? null : { rondas: true };
};
const lista = (separador: string | RegExp): ValidatorFn => c => {
  const partes = partir(String(c.value ?? ''), separador);
  return partes.length <= L.elementosMax && partes.every(p => p.length <= L.textoMax) ? null : { lista: true };
};
const textoCorto = Validators.maxLength(L.textoMax);

/** Preferencias del torneo activo. Para añadir un campo: ampliar `Preferencias` (core/models y backend), su control en `form`, su `<mat-form-field>` y `aFormulario`/`aPreferencias`. */
@Component({
  selector: 'app-preferencias',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInput, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './preferencias.scss',
  template: `
    <h1>Preferencias</h1>
    @if (errorCarga()) {
      <p class="error" role="alert">No se pudieron cargar las preferencias. Recarga la página e inténtalo de nuevo.</p>
    }
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <fieldset>
        <legend>Torneo</legend>
        <mat-form-field>
          <mat-label>Nombre del torneo</mat-label>
          <input matInput name="nombre" formControlName="nombre" autocomplete="off" />
          <mat-error>Máximo 100 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Fecha del torneo</mat-label>
          <input matInput type="date" name="fecha" formControlName="fecha" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Número de rondas</mat-label>
          <input matInput type="number" inputmode="numeric" min="1" max="15" step="1" name="rondasPrevistas" formControlName="rondasPrevistas" />
          <mat-hint>Solo informativo: se muestra en la vista pública como «Ronda 3 de 5».</mat-hint>
          <mat-error>Un número entero entre 1 y 15.</mat-error>
        </mat-form-field>
      </fieldset>

      <fieldset>
        <legend>Puntos por partida</legend>
        @if (hayRondas()) {
          <p class="aviso info" role="note">Ya hay rondas generadas: si cambias los puntos, la clasificación se recalculará con los nuevos valores.</p>
        }
        <div class="puntos">
          @for (p of puntos; track p.nombre) {
            <mat-form-field>
              <mat-label>{{ p.etiqueta }}</mat-label>
              <input matInput type="number" inputmode="numeric" min="0" max="20" step="1" [name]="p.nombre" [formControlName]="p.nombre" />
              <mat-error>Un número entero entre 0 y 20.</mat-error>
            </mat-form-field>
          }
        </div>
      </fieldset>

      <fieldset>
        <legend>Emparejamientos</legend>
        <label class="casilla">
          <input type="checkbox" name="evitarMismoClub" formControlName="evitarMismoClub" />
          Evitar el mismo club también en las rondas siguientes (la ronda 1 siempre lo evita)
        </label>
        <mat-form-field>
          <mat-label>Clubes exentos de la restricción (separados por comas)</mat-label>
          <input matInput name="clubesExentos" formControlName="clubesExentos" autocomplete="off" />
          <mat-error>Hasta 20 clubes de 100 caracteres como máximo.</mat-error>
        </mat-form-field>
      </fieldset>

      <fieldset>
        <legend>Hoja de inicio</legend>
        <mat-form-field>
          <mat-label>Fecha y lugar</mat-label>
          <input matInput name="fechaLugar" formControlName="fechaLugar" autocomplete="off" />
          <mat-error>Máximo 100 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Organizador / club</mat-label>
          <input matInput name="organizador" formControlName="organizador" autocomplete="off" />
          <mat-error>Máximo 100 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Lema</mat-label>
          <input matInput name="lema" formControlName="lema" autocomplete="off" />
          <mat-error>Máximo 100 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Condiciones del torneo (una por línea)</mat-label>
          <textarea matInput name="condiciones" formControlName="condiciones" rows="4"></textarea>
          <mat-error>Hasta 20 condiciones de 100 caracteres como máximo.</mat-error>
        </mat-form-field>
      </fieldset>

      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }
      @if (guardado()) {
        <p class="guardado" role="status">Preferencias guardadas.</p>
      }
      <div>
        <button mat-flat-button type="submit" [disabled]="enviando() || !cargada()">Guardar</button>
      </div>
    </form>
  `,
})
export class PreferenciasPagina implements OnInit {
  readonly #api = inject(PreferenciasApi);
  /** Solo para saber si hay rondas generadas (avisar de que cambiar los puntos recalcula la clasificación). */
  protected readonly hayRondas = toSignal(inject(JugadoresApi).hayRondas().pipe(catchError(() => of(false))), { initialValue: false });

  protected readonly puntos = [
    { nombre: 'victoria', etiqueta: 'Victoria' },
    { nombre: 'empate', etiqueta: 'Empate' },
    { nombre: 'derrota', etiqueta: 'Derrota' },
    { nombre: 'secundario', etiqueta: 'Obj. secundario' },
    { nombre: 'descanso', etiqueta: 'Descanso (bye)' },
  ] as const;

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: textoCorto }),
    fecha: new FormControl('', { nonNullable: true }),
    rondasPrevistas: new FormControl<number | null>(null, rondas),
    victoria: new FormControl<number | null>(null, punto),
    empate: new FormControl<number | null>(null, punto),
    derrota: new FormControl<number | null>(null, punto),
    secundario: new FormControl<number | null>(null, punto),
    descanso: new FormControl<number | null>(null, punto),
    evitarMismoClub: new FormControl(false, { nonNullable: true }),
    clubesExentos: new FormControl('', { nonNullable: true, validators: lista(',') }),
    fechaLugar: new FormControl('', { nonNullable: true, validators: textoCorto }),
    organizador: new FormControl('', { nonNullable: true, validators: textoCorto }),
    lema: new FormControl('', { nonNullable: true, validators: textoCorto }),
    condiciones: new FormControl('', { nonNullable: true, validators: lista(/\r?\n/) }),
  });

  protected readonly cargada = signal(false);
  protected readonly errorCarga = signal(false);
  protected readonly enviando = signal(false);
  protected readonly guardado = signal(false);
  protected readonly error = signal('');

  constructor() {
    // Cualquier edición retira el aviso de «guardado» y el error anterior.
    this.form.valueChanges.subscribe(() => { this.guardado.set(false); this.error.set(''); });
  }

  ngOnInit(): void {
    this.#api.cargar().subscribe({
      next: p => { this.aFormulario(p); this.cargada.set(true); },
      // Sin cargar no se deja guardar: se pisarían las preferencias reales con los valores vacíos del formulario.
      error: () => this.errorCarga.set(true),
    });
  }

  protected guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.enviando.set(true);
    this.error.set('');
    this.#api.guardar(this.aPreferencias()).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) { this.aFormulario(r.preferencias); this.guardado.set(true); }
      else this.error.set(r.error);
    });
  }

  private aFormulario(p: Preferencias): void {
    this.form.reset({
      nombre: p.nombre, fecha: p.fecha, rondasPrevistas: p.rondasPrevistas,
      victoria: p.puntos.victoria, empate: p.puntos.empate, derrota: p.puntos.derrota, secundario: p.puntos.secundario, descanso: p.puntos.descanso,
      evitarMismoClub: p.evitarMismoClubEnSiguientes,
      clubesExentos: unido(p.clubesExentos, ', '),
      fechaLugar: p.hoja.fechaLugar, organizador: p.hoja.organizador, lema: p.hoja.lema, condiciones: unido(p.hoja.condiciones, '\n'),
    }, { emitEvent: false });
  }

  private aPreferencias(): Preferencias {
    const v = this.form.getRawValue();
    return {
      nombre: v.nombre.trim(),
      fecha: v.fecha,
      puntos: { victoria: v.victoria ?? 0, empate: v.empate ?? 0, derrota: v.derrota ?? 0, secundario: v.secundario ?? 0, descanso: v.descanso ?? 0 },
      rondasPrevistas: v.rondasPrevistas ?? L.rondasMin,
      evitarMismoClubEnSiguientes: v.evitarMismoClub,
      clubesExentos: partir(v.clubesExentos, ','),
      hoja: { fechaLugar: v.fechaLugar.trim(), organizador: v.organizador.trim(), lema: v.lema.trim(), condiciones: partir(v.condiciones, /\r?\n/) },
    };
  }
}
