import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { map } from 'rxjs';
import { AvisosLista } from './core/avisos/avisos-lista';
import { Cabecera } from './layout/cabecera/cabecera';
import { MenuLateral } from './layout/menu-lateral/menu-lateral';
import { Migas } from './layout/migas/migas';

/** A partir de este ancho el menú queda fijo a la izquierda (840 px: límite «medium» de Material). */
const ANCHO_MENU_FIJO = '(min-width: 840px)';

@Component({
  imports: [RouterOutlet, MatSidenavModule, Cabecera, MenuLateral, Migas, AvisosLista],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly ancho = toSignal(
    inject(BreakpointObserver).observe(ANCHO_MENU_FIJO).pipe(map(e => e.matches)),
    { initialValue: false },
  );
  /** Estado del cajón en pantallas estrechas. */
  protected readonly cajonAbierto = signal(false);
  protected readonly menuAbierto = computed(() => this.ancho() || this.cajonAbierto());

  constructor() {
    // Al pasar a pantalla ancha el menú ya es fijo; se descarta el estado del cajón.
    effect(() => { if (this.ancho()) this.cajonAbierto.set(false); });
  }

  protected alternar(): void { this.cajonAbierto.update(v => !v); }
  protected cerrarCajon(): void { this.cajonAbierto.set(false); }
}
