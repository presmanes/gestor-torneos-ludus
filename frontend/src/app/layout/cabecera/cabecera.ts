import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatToolbar } from '@angular/material/toolbar';
import { Tema } from '../../core/tema/tema';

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
        <button mat-button type="button" (click)="tema.siguiente()"
                [attr.aria-label]="'Cambiar el tema. Tema actual: ' + tema.etiqueta()">
          Tema: {{ tema.etiqueta() }}
        </button>
      </mat-toolbar>
    </header>
  `,
})
export class Cabecera {
  /** Solo en pantallas estrechas: en las anchas el menú está siempre visible. */
  readonly conBotonMenu = input(false);
  readonly menuAbierto = input(false);
  readonly alternarMenu = output<void>();
  protected readonly tema = inject(Tema);
}
