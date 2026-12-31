import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type PreferenciaTema = 'sistema' | 'claro' | 'oscuro';

const CLAVE = 'gestor_torneos_tema';
const ORDEN: readonly PreferenciaTema[] = ['sistema', 'claro', 'oscuro'];
const ESQUEMA: Record<PreferenciaTema, string> = { sistema: 'light dark', claro: 'light', oscuro: 'dark' };
const ETIQUETA: Record<PreferenciaTema, string> = { sistema: 'automático', claro: 'claro', oscuro: 'oscuro' };

/** Tema claro/oscuro: por defecto el del dispositivo; la elección del usuario se recuerda en este navegador. */
@Injectable({ providedIn: 'root' })
export class Tema {
  readonly #doc = inject(DOCUMENT);
  readonly #preferencia = signal<PreferenciaTema>(this.#leer());

  readonly preferencia = this.#preferencia.asReadonly();
  readonly etiqueta = computed(() => ETIQUETA[this.#preferencia()]);

  constructor() {
    this.#aplicar(this.#preferencia());
  }

  /** Cicla automático → claro → oscuro → automático. */
  siguiente(): void {
    const actual = ORDEN.indexOf(this.#preferencia());
    const nueva = ORDEN[(actual + 1) % ORDEN.length] ?? 'sistema';
    this.#preferencia.set(nueva);
    this.#aplicar(nueva);
    try { this.#doc.defaultView?.localStorage.setItem(CLAVE, nueva); } catch { /* almacenamiento bloqueado: no se recuerda */ }
  }

  #leer(): PreferenciaTema {
    try {
      const v = this.#doc.defaultView?.localStorage.getItem(CLAVE);
      return ORDEN.find(p => p === v) ?? 'sistema';
    } catch {
      return 'sistema';
    }
  }

  #aplicar(p: PreferenciaTema): void {
    this.#doc.documentElement.style.colorScheme = ESQUEMA[p];
  }
}
