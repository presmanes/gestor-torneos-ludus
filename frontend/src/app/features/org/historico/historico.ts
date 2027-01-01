import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { HistoricoApi } from '../../../core/api/historico-api';
import { ArchivosLocales } from '../../../core/archivos-locales';
import { DetalleRegistro, EstadisticasHistorico, ResumenRegistro } from '../../../core/models/historico';
import { ConfirmarDialogo, DatosConfirmacion } from '../rondas/confirmar-dialogo';
import { DatosEditarRegistro, EditarRegistroDialogo } from './editar-registro-dialogo';

@Component({
  selector: 'app-historico',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './historico.scss',
  template: `
    <h1>Histórico</h1>

    @if (errorCarga()) {
      <p class="error" role="alert">No se pudo cargar el histórico. Recarga la página e inténtalo de nuevo.</p>
    } @else if (estadisticas(); as e) {
      @if (aviso()) {
        <p class="mut" role="status">{{ aviso() }}</p>
      }
      @if (errorAccion()) {
        <p class="error" role="alert">{{ errorAccion() }}</p>
      }

      <p class="herramientas">
        <button mat-stroked-button type="button" [disabled]="!e.anios.length || ocupado()" (click)="exportar()">Exportar</button>
        <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="archivo.click()">Importar histórico</button>
        <input #archivo type="file" name="archivo" accept=".json,application/json" class="visually-hidden" tabindex="-1" aria-label="Archivo de histórico a importar" (change)="importar($event)" />
      </p>

      @if (e.anios.length) {
        <p class="filtro">
          <label>Año
            <select name="anio" (change)="cambiarAnio($any($event.target).value)">
              <option value="" [selected]="anio() === ''">Todos</option>
              @for (a of e.anios; track a) {
                <option [value]="a" [selected]="a === anio()">{{ a }}</option>
              }
            </select>
          </label>
        </p>
      }

      @if (!lista().length) {
        <p class="mut">{{ anio() ? 'No hay torneos archivados en ese año.' : 'Todavía no hay torneos archivados.' }}</p>
      } @else {
        <dl class="kpis caja">
          <div><dt>Torneos</dt>&ngsp;<dd>{{ e.torneos }}</dd></div>
          <div><dt>Participaciones</dt>&ngsp;<dd>{{ e.participaciones }}</dd></div>
          <div><dt>Jugadores</dt>&ngsp;<dd>{{ e.jugadores }}</dd></div>
          <div><dt>Partidas</dt>&ngsp;<dd>{{ e.partidas }}</dd></div>
          <div><dt>Victorias Aliados</dt>&ngsp;<dd>{{ e.bando.aliados }}</dd></div>
          <div><dt>Victorias Eje</dt>&ngsp;<dd>{{ e.bando.eje }}</dd></div>
          <div><dt>Empates</dt>&ngsp;<dd>{{ e.bando.empates }}</dd></div>
          <div><dt>Espejo</dt>&ngsp;<dd>{{ e.bando.espejo }}</dd></div>
        </dl>

        <section class="caja">
          <h2>Torneos</h2>
          <div class="tabla-scroll">
            <table aria-label="Torneos archivados">
              <thead>
                <tr><th scope="col">Nombre</th><th scope="col">Fecha</th><th scope="col">Organizador</th><th scope="col" class="num">Jugadores</th><th scope="col">Campeón</th><th scope="col"><span class="visually-hidden">Acciones</span></th></tr>
              </thead>
              <tbody>
                @for (r of lista(); track r.id) {
                  <tr>
                    <td>{{ r.nombre }}</td>
                    <td>{{ r.fecha || '—' }}</td>
                    <td>{{ r.organizador || '—' }}</td>
                    <td class="num">{{ r.jugadores }}</td>
                    <td>{{ r.campeon || '—' }}</td>
                    <td class="acciones">
                      <button mat-button type="button" [attr.aria-label]="'Ver ' + r.nombre" (click)="ver(r)">Ver</button>
                      <button mat-button type="button" aria-haspopup="dialog" [attr.aria-label]="'Editar ' + r.nombre" (click)="editar(r)">Editar</button>
                      <button mat-button type="button" aria-haspopup="dialog" [attr.aria-label]="'Borrar ' + r.nombre" (click)="pedirBorrado(r)">Borrar</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        @if (detalle() || errorDetalle()) {
          <section class="detalle caja" aria-labelledby="titulo-detalle">
            @if (detalle(); as d) {
              <h2 id="titulo-detalle">Clasificación de {{ d.name }}</h2>
              <div class="tabla-scroll">
                <table aria-label="Clasificación del torneo archivado">
                  <thead>
                    <tr>
                      <th scope="col">Pos</th><th scope="col">Jugador</th><th scope="col">Club</th><th scope="col">Ejército</th><th scope="col">Bando</th>
                      <th scope="col" class="num">Pts</th><th scope="col" class="num">V</th><th scope="col" class="num">E</th><th scope="col" class="num">D</th><th scope="col" class="num">Dif. dados</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (f of d.standings; track f.rank) {
                      <tr [class.baja]="f.baja">
                        <td>{{ f.rank }}</td>
                        <td>{{ f.name }}@if (f.baja) {&ngsp;(baja)}</td>
                        <td>{{ f.club || '—' }}</td>
                        <td>{{ f.nacion || '—' }}</td>
                        <td>{{ f.bando || '—' }}</td>
                        <td class="num"><b>{{ f.pts }}</b></td>
                        <td class="num">{{ f.w }}</td>
                        <td class="num">{{ f.d }}</td>
                        <td class="num">{{ f.l }}</td>
                        <td class="num">{{ f.diff }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <h2 id="titulo-detalle">Detalle</h2>
              <p class="error" role="alert">No se pudo cargar el detalle. Inténtalo de nuevo.</p>
            }
            <button mat-stroked-button type="button" (click)="cerrarDetalle()">Cerrar detalle</button>
          </section>
        }

        <section class="caja">
          <h2>Palmarés</h2>
          <div class="tabla-scroll">
            <table aria-label="Palmarés por jugador">
              <thead>
                <tr>
                  <th scope="col">Jugador</th><th scope="col" class="num">Torneos</th><th scope="col" class="num">V</th><th scope="col" class="num">E</th><th scope="col" class="num">D</th>
                  <th scope="col" class="num">Pts</th><th scope="col" class="num">Títulos</th><th scope="col" class="num">Podios</th><th scope="col" class="num">Mejor</th><th scope="col">Ejército</th><th scope="col" class="num">% vict.</th>
                </tr>
              </thead>
              <tbody>
                @for (p of e.palmares; track p.nombre) {
                  <tr>
                    <td>{{ p.nombre }}</td>
                    <td class="num">{{ p.torneos }}</td><td class="num">{{ p.victorias }}</td><td class="num">{{ p.empates }}</td><td class="num">{{ p.derrotas }}</td>
                    <td class="num"><b>{{ p.puntos }}</b></td><td class="num">{{ p.titulos }}</td><td class="num">{{ p.podios }}</td>
                    <td class="num">{{ p.mejorPuesto ?? '—' }}</td><td>{{ p.ejercito || '—' }}</td><td class="num">{{ porcentaje(p.porcentaje) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="caja">
          <h2>Ejércitos</h2>
          <div class="tabla-scroll">
            <table aria-label="Ranking de ejércitos">
              <thead>
                <tr><th scope="col">Ejército</th><th scope="col">Bando</th><th scope="col" class="num">Part.</th><th scope="col" class="num">V</th><th scope="col" class="num">E</th><th scope="col" class="num">D</th><th scope="col" class="num">% vict.</th></tr>
              </thead>
              <tbody>
                @for (x of e.ejercitos; track x.nombre) {
                  <tr>
                    <td>{{ x.nombre }}</td><td>{{ x.bando || '—' }}</td>
                    <td class="num">{{ x.participaciones }}</td><td class="num">{{ x.victorias }}</td><td class="num">{{ x.empates }}</td><td class="num">{{ x.derrotas }}</td>
                    <td class="num">{{ porcentaje(x.porcentaje) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    }
  `,
})
export class HistoricoPagina implements OnInit {
  readonly #api = inject(HistoricoApi);
  readonly #dialogo = inject(MatDialog);
  readonly #archivos = inject(ArchivosLocales);

  protected readonly estadisticas = signal<EstadisticasHistorico | null>(null);
  protected readonly lista = signal<ResumenRegistro[]>([]);
  protected readonly anio = signal('');
  protected readonly errorCarga = signal(false);
  protected readonly errorAccion = signal('');
  protected readonly aviso = signal('');
  protected readonly detalle = signal<DetalleRegistro | null>(null);
  protected readonly errorDetalle = signal(false);
  protected readonly ocupado = signal(false);

  ngOnInit(): void {
    this.#cargar();
  }

  protected porcentaje(p: number): string {
    return `${Math.round(p * 100)} %`;
  }

  protected cambiarAnio(valor: string): void {
    this.anio.set(valor);
    this.cerrarDetalle();
    this.#cargar();
  }

  protected ver(r: ResumenRegistro): void {
    this.detalle.set(null);
    this.errorDetalle.set(false);
    this.#api.detalle(r.id).subscribe({
      next: d => this.detalle.set(d),
      error: () => this.errorDetalle.set(true),
    });
  }

  protected exportar(): void {
    this.ocupado.set(true);
    this.#api.exportar().subscribe(r => {
      this.ocupado.set(false);
      if (r.ok) {
        this.errorAccion.set('');
        this.#archivos.descargar(r.valor.nombre, r.valor.contenido);
      } else {
        this.aviso.set('');
        this.errorAccion.set(r.error);
      }
    });
  }

  protected async importar(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const fichero = entrada.files?.[0];
    entrada.value = '';
    if (!fichero) return;
    this.aviso.set('');
    this.errorAccion.set('');
    let contenido: unknown;
    try {
      contenido = JSON.parse(await this.#archivos.leerTexto(fichero));
    } catch (e) {
      this.errorAccion.set(e instanceof SyntaxError ? 'El archivo no es un JSON válido.' : 'No se pudo leer el archivo.');
      return;
    }
    this.ocupado.set(true);
    this.#api.importar(contenido).subscribe(r => {
      this.ocupado.set(false);
      if (!r.ok) {
        this.errorAccion.set(r.error);
        return;
      }
      const { leidos, nuevos, actualizados } = r.valor;
      this.#tras(`Importación terminada: ${leidos} leídos, ${nuevos} nuevos y ${actualizados} actualizados.`);
    });
  }

  protected cerrarDetalle(): void {
    this.detalle.set(null);
    this.errorDetalle.set(false);
  }

  protected editar(r: ResumenRegistro): void {
    this.#dialogo.open<EditarRegistroDialogo, DatosEditarRegistro, ResumenRegistro | undefined>(EditarRegistroDialogo, { data: { registro: r } })
      .beforeClosed().subscribe(guardado => {
        if (!guardado) return;
        this.#tras('Registro actualizado.');
        if (this.detalle()?.id === guardado.id) this.cerrarDetalle();
      });
  }

  protected pedirBorrado(r: ResumenRegistro): void {
    const datos: DatosConfirmacion = {
      titulo: 'Borrar del histórico',
      mensaje: `Se borrará «${r.nombre}» del histórico y no se podrá recuperar.`,
      confirmar: 'Borrar registro',
    };
    this.#dialogo.open<ConfirmarDialogo, DatosConfirmacion, boolean | undefined>(ConfirmarDialogo, { data: datos, role: 'alertdialog', ariaDescribedBy: 'confirmar-mensaje' })
      .beforeClosed().subscribe(ok => { if (ok) this.#borrar(r); });
  }

  #borrar(r: ResumenRegistro): void {
    this.#api.borrar(r.id).subscribe(res => {
      if (!res.ok) {
        this.aviso.set('');
        this.errorAccion.set(res.error);
        return;
      }
      if (this.detalle()?.id === r.id) this.cerrarDetalle();
      this.#tras('Registro borrado.');
    });
  }

  #tras(mensaje: string): void {
    this.errorAccion.set('');
    this.aviso.set(mensaje);
    this.#cargar();
  }

  #cargar(): void {
    const anio = this.anio() || undefined;
    forkJoin([this.#api.estadisticas(anio), this.#api.listar(anio)]).subscribe({
      next: ([estadisticas, lista]) => {
        this.errorCarga.set(false);
        this.estadisticas.set(estadisticas);
        this.lista.set(lista);
      },
      error: () => this.errorCarga.set(true),
    });
  }
}
