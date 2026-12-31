/**
 * Lector CSV mínimo para la importación de jugadores: separador `,` o `;` (se detecta en la cabecera), comillas dobles
 * con `""` escapado, BOM, CRLF y líneas vacías. Devuelve una fila por línea con las cabeceras en minúsculas y recortadas.
 * Provisional: la importación real la hará el servidor con el motor.
 */
export function parseCsv(texto: string): Array<Record<string, string>> {
  const t = texto.replace(/^\uFEFF/, '');
  const primera = t.split(/\r\n|\n|\r/, 1)[0] ?? '';
  const sep = (primera.match(/;/g)?.length ?? 0) >= (primera.match(/,/g)?.length ?? 0) && primera.includes(';') ? ';' : ',';

  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let entreComillas = false;
  const cerrarCelda = (): void => { fila.push(celda); celda = ''; };
  const cerrarFila = (): void => { cerrarCelda(); filas.push(fila); fila = []; };

  for (let i = 0; i < t.length; i++) {
    const c = t[i] as string;
    if (entreComillas) {
      if (c === '"') {
        if (t[i + 1] === '"') { celda += '"'; i++; } else entreComillas = false;
      } else celda += c;
    } else if (c === '"') entreComillas = true;
    else if (c === sep) cerrarCelda();
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      cerrarFila();
    } else celda += c;
  }
  if (celda !== '' || fila.length) cerrarFila();

  const utiles = filas.filter(f => f.some(c => c.trim() !== ''));
  const cabecera = utiles[0];
  if (!cabecera) return [];
  const claves = cabecera.map(c => c.trim().toLowerCase());
  return utiles.slice(1).map(f => Object.fromEntries(claves.map((k, i) => [k, f[i] ?? ''])));
}
