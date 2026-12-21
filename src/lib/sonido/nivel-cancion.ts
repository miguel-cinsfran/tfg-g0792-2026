import { volumenMusica } from './musica';

export type NivelCancion = 'plena' | 'baja';

// Con el volumen de fábrica la canción guarda con los golpes la relación de la mezcla de referencia.
const GANANCIA_CANCION = 1.17;
const VOLUMEN_BAJO = 0.77;
const VOLUMEN_ATENUADO = 0.5;
const FRECUENCIA_PLENA = 20000;
const FRECUENCIA_BAJA = 650;

export function volumenDe(nivel: NivelCancion, atenuada: boolean): number {
	const nivelVolumen = nivel === 'baja' ? VOLUMEN_BAJO : 1;
	return volumenMusica() * GANANCIA_CANCION * Math.min(nivelVolumen, atenuada ? VOLUMEN_ATENUADO : 1);
}

export function frecuenciaDe(nivel: NivelCancion): number {
	return nivel === 'baja' ? FRECUENCIA_BAJA : FRECUENCIA_PLENA;
}
