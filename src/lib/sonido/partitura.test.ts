import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { partituraDeRitmo, partituraDeTiempo, type Golpe } from './partitura';

function golpe(ms: number, tipo: Golpe['tipo'], grado: number | null = null): Golpe {
	return { ms, tipo, grado };
}

function desde(completa: Golpe[], corte: number): Golpe[] {
	return [
		completa[0],
		...completa
			.slice(1)
			.filter((g) => g.ms > corte)
			.map((g) => ({ ...g, ms: g.ms - corte }))
	];
}

function crecientes(golpes: Golpe[]): boolean {
	return golpes.every((g, i) => i === 0 || g.ms > golpes[i - 1].ms);
}

describe('partituraDeRitmo', () => {
	it('dos repeticiones de tres segundos', () => {
		expect(partituraDeRitmo(2, 3)).toEqual([
			golpe(0, 'empezar'),
			golpe(1500, 'caja'),
			golpe(3000, 'bombo', 0),
			golpe(4500, 'caja'),
			golpe(6000, 'bombo', 1)
		]);
	});

	it('desde la cuarta repetición solo trae lo que falta, con su grado', () => {
		expect(partituraDeRitmo(5, 3, 3)).toEqual([
			golpe(0, 'empezar'),
			golpe(1500, 'caja'),
			golpe(3000, 'bombo', 3),
			golpe(4500, 'caja'),
			golpe(6000, 'bombo', 4)
		]);
	});

	it('una repetición larga se parte en cuatro con la caja en la mitad', () => {
		expect(partituraDeRitmo(1, 6)).toEqual([
			golpe(0, 'empezar'),
			golpe(1500, 'caja-suave'),
			golpe(3000, 'caja'),
			golpe(4500, 'caja-suave'),
			golpe(6000, 'bombo', 0)
		]);
	});

	it('de 1 a 8 segundos los golpes crecen, hay uno por repetición y ningún hueco pasa de 2 s', () => {
		const segundos = fc.integer({ min: 2, max: 16 }).map((n) => n / 2);
		const cantidad = fc.integer({ min: 1, max: 30 });
		const hechas = fc.integer({ min: 0, max: 30 });

		fc.assert(
			fc.property(segundos, cantidad, hechas, (segPorRep, repeticiones, yaHechas) => {
				const desdeInicio = Math.min(yaHechas, repeticiones);
				const completa = partituraDeRitmo(repeticiones, segPorRep);
				const falta = partituraDeRitmo(repeticiones, segPorRep, desdeInicio);

				expect(falta).toEqual(desde(completa, desdeInicio * segPorRep * 1000));
				expect(crecientes(falta)).toBe(true);
				for (let i = 1; i < falta.length; i += 1) {
					expect(falta[i].ms - falta[i - 1].ms).toBeLessThanOrEqual(2000);
				}
				const bombos = falta.filter((g) => g.tipo === 'bombo');
				expect(bombos).toHaveLength(repeticiones - desdeInicio);
				expect(bombos.map((g) => g.grado)).toEqual(
					Array.from({ length: repeticiones - desdeInicio }, (_, i) => (desdeInicio + i) % 5)
				);
			})
		);
	});
});

describe('partituraDeTiempo', () => {
	it('ocho segundos: bombo en el primero y en los cinco últimos', () => {
		expect(partituraDeTiempo(8)).toEqual([
			golpe(0, 'empezar'),
			golpe(1000, 'bombo'),
			golpe(2000, 'caja-suave'),
			golpe(3000, 'bombo', 0),
			golpe(4000, 'bombo', 1),
			golpe(5000, 'bombo', 2),
			golpe(6000, 'bombo', 3),
			golpe(7000, 'bombo', 4)
		]);
	});

	it('veinte segundos desde el octavo sigue con la cuenta corrida', () => {
		expect(partituraDeTiempo(20, 8)).toEqual([
			golpe(0, 'empezar'),
			golpe(1000, 'caja'),
			golpe(2000, 'caja-suave'),
			golpe(3000, 'caja'),
			golpe(4000, 'caja-suave'),
			golpe(5000, 'caja'),
			golpe(6000, 'caja-suave'),
			golpe(7000, 'bombo', 0),
			golpe(8000, 'bombo', 1),
			golpe(9000, 'bombo', 2),
			golpe(10000, 'bombo', 3),
			golpe(11000, 'bombo', 4)
		]);
	});

	it('pedirla desde cualquier segundo es la lista entera sin lo ya cumplido', () => {
		const segundos = fc.integer({ min: 1, max: 30 });
		const hechos = fc.integer({ min: 0, max: 30 });

		fc.assert(
			fc.property(segundos, hechos, (duracion, yaHechos) => {
				const desdeInicio = Math.min(yaHechos, duracion);
				const completa = partituraDeTiempo(duracion);
				const falta = partituraDeTiempo(duracion, desdeInicio);

				expect(falta).toEqual(desde(completa, desdeInicio * 1000));
				expect(crecientes(falta)).toBe(true);
			})
		);
	});
});
