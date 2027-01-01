const POR_DEFECTO = '/org';

/**
 * Destino tras iniciar sesión: solo rutas internas de la aplicación. Cualquier otra cosa (URL absoluta, `//host`, barras
 * invertidas, `javascript:`…) o volver a `/login` cae en `/org`, para que el parámetro `volver` no permita redirecciones abiertas.
 */
export function destinoSeguro(volver: string | null | undefined): string {
  if (typeof volver !== 'string' || !volver.startsWith('/') || volver.startsWith('//')) return POR_DEFECTO;
  if (volver.includes('\\') || /%5c/i.test(volver)) return POR_DEFECTO;
  if (/^\/login(?:[?#/]|$)/.test(volver)) return POR_DEFECTO;
  return volver;
}
