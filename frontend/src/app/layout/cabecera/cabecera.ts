import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatToolbar } from '@angular/material/toolbar';
import { Sesion } from '../../core/auth/sesion';
import { ICONOS } from '../menu-lateral/iconos';

@Component({
  selector: 'app-cabecera',
  imports: [RouterLink, MatButton, MatToolbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './cabecera.scss',
  template: `
    <header>
      <mat-toolbar>
        @if (conBotonMenu()) {
          <button mat-button type="button" aria-controls="menu-lateral"
                  [attr.aria-expanded]="menuAbierto()"
                  [attr.aria-label]="menuAbierto() ? 'Cerrar menú' : 'Abrir menú'"
                  (click)="alternarMenu.emit()">Menú</button>
        }
        <a class="marca" routerLink="/">
          <img class="logo" src="logo-ludus.png" alt="Logotipo de LUDUS Foramontanos" width="40" height="40" />
          <span class="textos">
            <span class="titulo">LUDUS Foramontanos</span>
            <span class="subtitulo">Gestor de torneos</span>
          </span>
        </a>
        <span class="espacio"></span>
        @if (sesion.usuario(); as usuario) {
          <button mat-button type="button" (click)="salir()" [attr.aria-label]="'Cerrar la sesión de ' + usuario">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false"><path [attr.d]="iconoSalir" /></svg>
            Salir ({{ usuario }})
          </button>
        }
      </mat-toolbar>
    </header>
  `,
})
export class Cabecera {
  /** Solo en pantallas estrechas: en las anchas el menú está siempre visible. */
  readonly conBotonMenu = input(false);
  readonly menuAbierto = input(false);
  readonly alternarMenu = output<void>();
  protected readonly sesion = inject(Sesion);
  protected readonly iconoSalir = ICONOS.salir;
  readonly #router = inject(Router);

  protected salir(): void {
    this.sesion.cerrar().subscribe(() => { void this.#router.navigateByUrl('/'); });
  }
}
