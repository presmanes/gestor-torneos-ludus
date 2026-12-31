import { TestBed } from '@angular/core/testing';
import { Proximamente } from './proximamente';

describe('Proximamente', () => {
  it('muestra el título recibido y el aviso, sin datos', async () => {
    const fixture = TestBed.createComponent(Proximamente);
    fixture.componentRef.setInput('titulo', 'Diplomas');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Diplomas');
    expect(el.querySelector('p')?.textContent).toContain('Próximamente');
  });
});
