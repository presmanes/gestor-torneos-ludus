import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator, MatPaginatorIntl, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltip } from '@angular/material/tooltip';
import { PaginadorEs } from '../../../core/i18n/paginador-es';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadorOrg, MAX_JUGADORES } from '../../../core/models/jugador-org';
import { BorrarJugadorDialogo } from './borrar-jugador-dialogo';
import { DatosJugadorDialogo, JugadorDialogo } from './jugador-dialogo';
import { ImportarCsvDialogo } from './importar-csv-dialogo';

@Component({
  selector: 'app-jugadores',
  imports: [MatTableModule, MatButton, MatIconButton, MatTooltip, MatPaginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Aquí y no en app.config: importar el paginador en la configuración lo metería en el paquete inicial (+200 kB).
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
  styleUrl: './jugadores.scss',
  template: `
    <div class="cabecera">
      <div>
        <h1>Jugadores</h1>
        <p class="contador">{{ jugadores().length }} de {{ max }} jugadores</p>
      </div>
      <div class="acciones">
        <button mat-stroked-button type="button" aria-haspopup="dialog" (click)="abrirImportacion()">Importar CSV</button>
        <button mat-flat-button type="button" aria-haspopup="dialog" (click)="abrirAlta()">Añadir jugador</button>
      </div>
    </div>

    <div class="tabla-scroll caja">
      <table mat-table [dataSource]="pagina()">
        <caption class="visually-hidden">Jugadores del torneo</caption>

        <ng-container matColumnDef="nombre">
          <th mat-header-cell *matHeaderCellDef scope="col">Jugador</th>
          <td mat-cell *matCellDef="let j">{{ j.nombre }}</td>
        </ng-container>
        <ng-container matColumnDef="club">
          <th mat-header-cell *matHeaderCellDef scope="col">Club</th>
          <td mat-cell *matCellDef="let j">{{ j.club }}</td>
        </ng-container>
        <ng-container matColumnDef="ejercito">
          <th mat-header-cell *matHeaderCellDef scope="col">Ejército</th>
          <td mat-cell *matCellDef="let j">{{ j.ejercito }}@if (j.bando) { <span class="bando" [class.bando-aliados]="j.bando === 'Aliados'" [class.bando-eje]="j.bando === 'Eje'">{{ j.bando }}</span> }</td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef scope="col">Estado</th>
          <td mat-cell *matCellDef="let j">{{ j.baja ? 'Baja' : 'Activo' }}</td>
        </ng-container>
        <ng-container matColumnDef="acciones">
          <th mat-header-cell *matHeaderCellDef scope="col">Acciones</th>
          <td mat-cell *matCellDef="let j">
            <button mat-icon-button type="button" (click)="abrirEdicion(j)"
                    matTooltip="Editar" [attr.aria-label]="'Editar a ' + j.nombre">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
                <path [attr.d]="iconoEditar" />
              </svg>
            </button>
            <button mat-icon-button type="button" (click)="cambiarBaja(j)"
                    [matTooltip]="j.baja ? 'Dar de alta' : 'Dar de baja'"
                    [attr.aria-label]="(j.baja ? 'Dar de alta a ' : 'Dar de baja a ') + j.nombre">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
                <path [attr.d]="j.baja ? iconoAlta : iconoBaja" />
              </svg>
            </button>
            <button mat-icon-button type="button" (click)="abrirBorrado(j)"
                    matTooltip="Borrar" [attr.aria-label]="'Borrar a ' + j.nombre">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
                <path [attr.d]="iconoBorrar" />
              </svg>
            </button>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas" [class.fila-baja]="fila.baja"></tr>
      </table>
    </div>
    <mat-paginator [length]="jugadores().length" [pageSize]="porPagina" [pageIndex]="indicePagina()"
                   [hidePageSize]="true" [showFirstLastButtons]="true" (page)="cambiarPagina($event)" />
  `,
})
export class Jugadores {
  readonly #api = inject(JugadoresApi);
  readonly #dialogo = inject(MatDialog);

  protected readonly max = MAX_JUGADORES;
  // Iconos propios (sin licencias de terceros): persona con «−» (baja) y persona con «+» (alta). Rejilla de 24×24.
  protected readonly iconoEditar = 'M4 17.5V20h2.5L17.8 8.7l-2.5-2.5zM19.6 6.9a.8.8 0 0 0 0-1.1l-1.4-1.4a.8.8 0 0 0-1.1 0l-1.1 1.1 2.5 2.5z';
  protected readonly iconoBorrar = 'M6 7h12v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM9 3h6l1 1h4v2H4V4h4z';
  protected readonly iconoBaja = 'M10 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM3 20c0-3.9 3.1-7 7-7s7 3.1 7 7zM16 8h6v2h-6z';
  protected readonly iconoAlta = 'M10 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM3 20c0-3.9 3.1-7 7-7s7 3.1 7 7zM16 8h6v2h-6zM18 6h2v6h-2z';
  protected readonly columnas = ['nombre', 'club', 'ejercito', 'estado', 'acciones'];
  protected readonly porPagina = 5;
  protected readonly jugadores = signal<JugadorOrg[]>([]);
  protected readonly indicePagina = signal(0);
  protected readonly pagina = computed(() => {
    const inicio = this.indicePagina() * this.porPagina;
    return this.jugadores().slice(inicio, inicio + this.porPagina);
  });

  constructor() {
    this.#cargar();
  }

  protected abrirAlta(): void {
    this.#dialogo.open<JugadorDialogo, undefined, JugadorOrg | undefined>(JugadorDialogo).beforeClosed().subscribe(j => {
      if (j) this.#cargar();
    });
  }

  protected abrirEdicion(j: JugadorOrg): void {
    this.#dialogo.open<JugadorDialogo, DatosJugadorDialogo, JugadorOrg | undefined>(JugadorDialogo, { data: { jugador: j } }).beforeClosed().subscribe(editado => {
      if (editado) this.#cargar();
    });
  }

  protected abrirBorrado(j: JugadorOrg): void {
    this.#dialogo.open<BorrarJugadorDialogo, DatosJugadorDialogo, boolean | undefined>(BorrarJugadorDialogo, {
      data: { jugador: j }, role: 'alertdialog', ariaDescribedBy: 'borrar-jugador-mensaje',
    }).beforeClosed().subscribe(borrado => {
      if (borrado) this.#cargar();
    });
  }

  protected abrirImportacion(): void {
    this.#dialogo.open<ImportarCsvDialogo, undefined, boolean | undefined>(ImportarCsvDialogo).beforeClosed().subscribe(cambio => {
      if (cambio) this.#cargar();
    });
  }

  protected cambiarPagina(e: PageEvent): void {
    this.indicePagina.set(e.pageIndex);
  }

  protected cambiarBaja(j: JugadorOrg): void {
    // Si falla, el aviso global ya informa y el jugador no cambia.
    this.#api.marcarBaja(j.id, !j.baja).subscribe({ next: () => this.#cargar(), error: () => undefined });
  }

  #cargar(): void {
    // Si falla, el aviso global ya informa y la tabla se queda como estaba.
    this.#api.listar().subscribe({
      next: js => {
        this.jugadores.set(js);
        // Si el borrado deja vacía la página actual, se vuelve a la última con datos.
        const ultima = Math.max(0, Math.ceil(js.length / this.porPagina) - 1);
        if (this.indicePagina() > ultima) this.indicePagina.set(ultima);
      },
      error: () => undefined,
    });
  }
}
