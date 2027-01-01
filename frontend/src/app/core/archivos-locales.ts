import { Injectable } from '@angular/core';

/** Archivos del equipo del usuario: descargar y leer. Aparte para poder sustituirlo en los tests. */
@Injectable({ providedIn: 'root' })
export class ArchivosLocales {
  descargar(nombre: string, contenido: string, tipo = 'application/json'): void {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  leerTexto(archivo: File): Promise<string> {
    return archivo.text();
  }
}
