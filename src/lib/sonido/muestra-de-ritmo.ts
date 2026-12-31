import { leerSegundosPorRepeticion } from '$lib/sesion/ajustes-sesion';
import { partituraDeRitmo } from './partitura';
import { sonarGolpe, type GolpeMuestra } from './reproducir';

let pendientes: ReturnType<typeof setTimeout>[] = [];

function cancelar(): void {
	for (const id of pendientes) clearTimeout(id);
	pendientes = [];
}

/** Toca dos repeticiones a la velocidad guardada y devuelve cómo cortarlas. */
export function escucharDosRepeticiones(): () => void {
	cancelar();
	const segundos = leerSegundosPorRepeticion();
	const golpes = partituraDeRitmo(2, segundos).filter((golpe) => golpe.tipo !== 'empezar');
	for (const golpe of golpes) {
		const muestra: GolpeMuestra = golpe.tipo === 'bombo' ? 'bombo' : 'caja';
		pendientes.push(setTimeout(() => sonarGolpe(muestra), golpe.ms));
	}
	return cancelar;
}
