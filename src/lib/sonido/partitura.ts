export interface Golpe {
	ms: number;
	tipo: 'empezar' | 'bombo' | 'caja' | 'caja-suave';
	grado: number | null;
}

export function partituraDeRitmo(repeticiones: number, segPorRep: number, hechas = 0): Golpe[] {
	const golpes: Golpe[] = [{ ms: 0, tipo: 'empezar', grado: null }];
	// Más de cuatro segundos partidos en cuatro cortes dejan huecos de a lo sumo dos.
	const cortes = segPorRep > 4 ? 4 : 2;

	for (let n = hechas + 1; n <= repeticiones; n += 1) {
		const base = (n - hechas - 1) * segPorRep * 1000;
		for (let corte = 1; corte <= cortes; corte += 1) {
			const ultimo = corte === cortes;
			golpes.push({
				ms: base + (segPorRep * 1000 * corte) / cortes,
				tipo: ultimo ? 'bombo' : corte === cortes / 2 ? 'caja' : 'caja-suave',
				grado: ultimo ? (n - 1) % 5 : null
			});
		}
	}
	return golpes;
}

export function partituraDeTiempo(segundos: number, hechos = 0): Golpe[] {
	const golpes: Golpe[] = [{ ms: 0, tipo: 'empezar', grado: null }];

	for (let s = hechos + 1; s <= segundos - 1; s += 1) {
		const faltan = segundos - s;
		let tipo: Golpe['tipo'];
		let grado: number | null = null;
		if (faltan >= 1 && faltan <= 5) {
			tipo = 'bombo';
			grado = 5 - faltan;
		} else if (s === 1) {
			tipo = 'bombo';
		} else {
			tipo = s % 2 === 1 ? 'caja' : 'caja-suave';
		}
		golpes.push({ ms: (s - hechos) * 1000, tipo, grado });
	}
	return golpes;
}
