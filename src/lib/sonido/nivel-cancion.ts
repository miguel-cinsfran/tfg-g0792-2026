import { volumenMusica } from './musica';

// Con el volumen de fábrica de 0,2 la canción guarda con los golpes la relación de la mezcla de referencia.
const GANANCIA_CANCION = 1.17;
const VOLUMEN_ATENUADO = 0.5;

export function volumenCancion(atenuada: boolean): number {
	return volumenMusica() * GANANCIA_CANCION * (atenuada ? VOLUMEN_ATENUADO : 1);
}
