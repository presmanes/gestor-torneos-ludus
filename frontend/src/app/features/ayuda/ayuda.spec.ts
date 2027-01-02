import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Ayuda } from './ayuda';

const PASOS_ESPERADOS: Array<[string, string]> = [
  ['Ajusta las preferencias', '/org/preferencias'],
  ['Inscribe a los jugadores', '/org/jugadores'],
  ['Sortea la ronda 1', '/org/rondas'],
  ['Imprime la hoja de inicio', '/org/hoja-inicio'],
  ['Anota los resultados de la ronda', '/org/rondas'],
  ['Sortea las rondas siguientes', '/org/rondas'],
  ['Revisa la hoja final y los premios', '/org/final'],
  ['Sortea el orden de elección de premios (opcional)', '/org/final'],
  ['Imprime los diplomas', '/org/diplomas'],
  ['Guarda el torneo en el histórico', '/org/final'],
];

describe('Ayuda (pública)', () => {
  // Sin HttpClient ni ningún proveedor de datos: es contenido estático.
  const abrir = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Ayuda);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const bloque = (titulo: string) => Array.from(el.querySelectorAll('section')).find(s => texto(s.querySelector('h2')) === titulo) as HTMLElement;
    return { el, texto, bloque };
  };

  it('tiene el título «Ayuda» y dos bloques: «Para los jugadores» y «Para el organizador»', () => {
    const { el, texto, bloque } = abrir();
    expect(texto(el.querySelector('h1'))).toBe('Ayuda');
    expect(Array.from(el.querySelectorAll('h2')).map(h => texto(h))).toEqual(['Para los jugadores', 'Para el organizador']);
    expect(bloque('Para los jugadores')).toBeDefined();
    expect(bloque('Para el organizador')).toBeDefined();
  });

  it('la guía del organizador es una lista ordenada de pasos, cada uno con enlace a su pantalla', () => {
    const { texto, bloque } = abrir();
    const pasos = Array.from(bloque('Para el organizador').querySelectorAll('ol.guia > li'));
    expect(pasos.map(p => [texto(p.querySelector('b')), p.querySelector('a')?.getAttribute('href')])).toEqual(PASOS_ESPERADOS);
  });

  it('los jugadores tienen 6 preguntas y el organizador 10, todas desplegables, cerradas al entrar y con respuesta', () => {
    const { texto, bloque } = abrir();
    for (const [titulo, n] of [['Para los jugadores', 6], ['Para el organizador', 10]] as const) {
      const preguntas = Array.from(bloque(titulo).querySelectorAll('details.pregunta'));
      expect(preguntas, titulo).toHaveLength(n);
      for (const p of preguntas) {
        expect(p.hasAttribute('open')).toBe(false);
        expect(texto(p.querySelector('summary')).length).toBeGreaterThan(10);
        expect(texto(p.querySelector('p')).length).toBeGreaterThan(20);
      }
    }
  });

  it('no arrastra lo que ya no existe en la aplicación (datos en el navegador, tema, cartel, misiones, QR, formulario)', () => {
    const { texto, el } = abrir();
    expect(texto(el)).not.toMatch(/navegador|localStorage|tema oscuro|\bQR\b|misi[oó]n|misiones|cartel|formulario/i);
  });

  it('no explica el desempate de la clasificación (la regla del Excel sigue sin portar)', () => {
    const { texto, el } = abrir();
    expect(texto(el)).not.toMatch(/¿Cómo se calcula la clasificación|diferencia de dados/i);
  });
});
