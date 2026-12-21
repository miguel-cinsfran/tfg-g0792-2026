import cancionesRaw from './canciones.json' with { type: 'json' };

export interface Cancion {
	archivo: string;
	tempo: number;
	tonica: number;
	modo: 'mayor' | 'menor';
	compases: number;
	fase_ms?: number;
}

export type Compas =
	| { tipo: 'ritmo'; segPorRep: number }
	| { tipo: 'tiempo' }
	| { tipo: 'libre' };

export const CANCIONES: readonly Cancion[] = cancionesRaw as Cancion[];

// Pasar de este margen cambia el carácter de la canción.
const TOLERANCIA = 0.06;

export function velocidadPara(cancion: Cancion, compas: Compas): number {
	if (compas.tipo === 'libre') return 1;
	if (compas.tipo === 'tiempo') {
		const pulsos = Math.max(2, Math.round(cancion.tempo / 60));
		return (60 * pulsos) / cancion.tempo;
	}
	const pulsos = Math.max(2, 2 * Math.round((compas.segPorRep * cancion.tempo) / 120));
	return (pulsos * 60) / (compas.segPorRep * cancion.tempo);
}

export function elegirCancion(
	compas: Compas,
	canciones: readonly Cancion[],
	sonadas: readonly string[],
	azar: () => number
): Cancion | null {
	const sirven = canciones.filter((c) => Math.abs(velocidadPara(c, compas) - 1) <= TOLERANCIA);
	if (sirven.length === 0) return null;

	const ultima = sonadas[sonadas.length - 1];
	const sinUltima = sirven.filter((c) => c.archivo !== ultima);
	const candidatas = sinUltima.length > 0 ? sinUltima : sirven;

	const veces = new Map<string, number>();
	for (const archivo of sonadas) veces.set(archivo, (veces.get(archivo) ?? 0) + 1);
	const menor = Math.min(...candidatas.map((c) => veces.get(c.archivo) ?? 0));
	const menosSonadas = candidatas.filter((c) => (veces.get(c.archivo) ?? 0) === menor);
	return menosSonadas[Math.floor(azar() * menosSonadas.length)] ?? null;
}

export function semitonosDe(cancion: Cancion | null, grado: number, velocidad = 1): number {
	const base = cancion === null ? 0 : cancion.tonica > 7 ? cancion.tonica - 12 : cancion.tonica;
	const corrida = cancion === null ? 0 : Math.round(12 * Math.log2(velocidad));
	const escala =
		cancion !== null && cancion.modo === 'menor' ? [0, 3, 5, 7, 12] : [0, 2, 4, 7, 12];
	return base + corrida + escala[((grado % 5) + 5) % 5];
}
