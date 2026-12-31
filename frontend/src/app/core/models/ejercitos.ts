import { Bando } from './torneo-publico';

export interface Ejercito {
  nombre: string;
  bando: Bando;
}

/**
 * Ejércitos de Bolt Action con su bando (el bando se deriva del ejército, nunca se teclea). Copia a mano de NATIONS del
 * motor (packages/engine/src/nations.ts), solo nombre y bando: los códigos de bandera tienen licencia sin verificar (AF §9).
 */
export const EJERCITOS: readonly Ejercito[] = [
  { nombre: 'Alemania', bando: 'Eje' },
  { nombre: 'Australia', bando: 'Aliados' },
  { nombre: 'Belgica', bando: 'Aliados' },
  { nombre: 'Bulgaria', bando: 'Eje' },
  { nombre: 'China Nacionalista KMT', bando: 'Aliados' },
  { nombre: 'China Comunista', bando: 'Aliados' },
  { nombre: 'China Señores de la guerra', bando: 'Aliados' },
  { nombre: 'Eslovaquia', bando: 'Eje' },
  { nombre: 'Finlandia', bando: 'Eje' },
  { nombre: 'Francia', bando: 'Aliados' },
  { nombre: 'Francia Libre', bando: 'Aliados' },
  { nombre: 'Francia de Vichi', bando: 'Eje' },
  { nombre: 'Gran Bretaña', bando: 'Aliados' },
  { nombre: 'Grecia', bando: 'Aliados' },
  { nombre: 'Holanda', bando: 'Aliados' },
  { nombre: 'Hungria', bando: 'Eje' },
  { nombre: 'Italia Regio Ejercito', bando: 'Eje' },
  { nombre: 'Republica Nacional de Italia', bando: 'Eje' },
  { nombre: 'Italia Cobeligerante', bando: 'Aliados' },
  { nombre: 'Japon', bando: 'Eje' },
  { nombre: 'SNLF Janpones', bando: 'Eje' },
  { nombre: 'Noruega', bando: 'Aliados' },
  { nombre: 'Partisanos', bando: 'Aliados' },
  { nombre: 'Polonia', bando: 'Aliados' },
  { nombre: 'Ejercito Popular de Polonia', bando: 'Aliados' },
  { nombre: 'Rumania', bando: 'Eje' },
  { nombre: 'URSS', bando: 'Aliados' },
  { nombre: 'USA', bando: 'Aliados' },
  { nombre: 'Canada', bando: 'Aliados' },
  { nombre: 'Nueva Zelanda', bando: 'Aliados' },
  { nombre: 'India', bando: 'Aliados' },
  { nombre: 'Sudafrica', bando: 'Aliados' },
  { nombre: 'Africa Oriental', bando: 'Aliados' },
  { nombre: 'Chindits', bando: 'Aliados' },
  { nombre: 'Division Azul', bando: 'Eje' },
  { nombre: 'Brasil', bando: 'Aliados' },
  { nombre: 'GCE Nacionales', bando: 'Eje' },
  { nombre: 'GCE Republica', bando: 'Aliados' },
  { nombre: 'GCE Italia', bando: 'Eje' },
];

export const bandoDe = (nombre: string): Bando | '' => EJERCITOS.find(e => e.nombre === nombre)?.bando ?? '';
