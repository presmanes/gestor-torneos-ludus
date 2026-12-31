import { TestBed } from '@angular/core/testing';
import { Tema } from './tema';

const CLAVE = 'gestor_torneos_tema';
const esquema = () => document.documentElement.style.colorScheme;

describe('Tema', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    TestBed.resetTestingModule();
  });

  afterEach(() => vi.restoreAllMocks());

  it('por defecto sigue al sistema (claro u oscuro según el dispositivo)', () => {
    const tema = TestBed.inject(Tema);
    expect(tema.preferencia()).toBe('sistema');
    expect(tema.etiqueta()).toBe('automático');
    expect(esquema()).toBe('light dark');
  });

  it('siguiente() cicla sistema → claro → oscuro → sistema, lo aplica y lo guarda', () => {
    const tema = TestBed.inject(Tema);
    tema.siguiente();
    expect([tema.preferencia(), tema.etiqueta(), esquema(), localStorage.getItem(CLAVE)]).toEqual(['claro', 'claro', 'light', 'claro']);
    tema.siguiente();
    expect([tema.preferencia(), tema.etiqueta(), esquema(), localStorage.getItem(CLAVE)]).toEqual(['oscuro', 'oscuro', 'dark', 'oscuro']);
    tema.siguiente();
    expect([tema.preferencia(), esquema(), localStorage.getItem(CLAVE)]).toEqual(['sistema', 'light dark', 'sistema']);
  });

  it('recupera la preferencia guardada al iniciar', () => {
    localStorage.setItem(CLAVE, 'oscuro');
    const tema = TestBed.inject(Tema);
    expect(tema.preferencia()).toBe('oscuro');
    expect(esquema()).toBe('dark');
  });

  it('ignora un valor guardado que no sea válido', () => {
    localStorage.setItem(CLAVE, 'rojo');
    expect(TestBed.inject(Tema).preferencia()).toBe('sistema');
  });

  it('si el almacenamiento no está disponible, funciona igualmente sin guardar', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const tema = TestBed.inject(Tema);
    expect(tema.preferencia()).toBe('sistema');
    expect(() => tema.siguiente()).not.toThrow();
    expect(tema.preferencia()).toBe('claro');
    expect(esquema()).toBe('light');
  });
});
