import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router } from '@angular/router';
import { destinoSeguro } from '../../../core/auth/destino';
import { Sesion } from '../../../core/auth/sesion';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInput, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './login.scss',
  template: `
    <h1>Acceso de organizador</h1>
    <form [formGroup]="form" (ngSubmit)="enviar()">
      <mat-form-field>
        <mat-label>Usuario</mat-label>
        <input matInput name="usuario" formControlName="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Contraseña</mat-label>
        <input matInput type="password" name="contrasena" formControlName="contrasena" autocomplete="current-password" />
      </mat-form-field>
      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }
      <button mat-flat-button type="submit" [disabled]="enviando()">Entrar</button>
    </form>
  `,
})
export class Login implements OnInit {
  readonly #sesion = inject(Sesion);
  readonly #router = inject(Router);

  /** Ruta a la que volver tras iniciar sesión (parámetro de la URL; se valida antes de usarlo). */
  readonly volver = input<string>();

  protected readonly form = new FormGroup({
    usuario: new FormControl('', { nonNullable: true, validators: Validators.required }),
    contrasena: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  ngOnInit(): void {
    // Con la sesión ya iniciada no tiene sentido mostrar el formulario.
    this.#sesion.comprobar().subscribe(hay => { if (hay) void this.#router.navigateByUrl(destinoSeguro(this.volver())); });
  }

  protected enviar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.enviando.set(true);
    this.error.set('');
    const { usuario, contrasena } = this.form.getRawValue();
    this.#sesion.iniciar(usuario, contrasena).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) void this.#router.navigateByUrl(destinoSeguro(this.volver()));
      else { this.error.set(r.error); this.form.controls.contrasena.reset(''); }
    });
  }
}
