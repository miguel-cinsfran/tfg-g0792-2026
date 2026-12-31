// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { partituraDeRitmo } from '$lib/sonido/partitura';
import type { CuadroRitmo } from './ritmo-figura';
import { cuadroDeSerie, msVueltaDe, nuevaMemoriaReloj, posturaDemostracion } from './reloj-figura';

const REPOSO: CuadroRitmo = {
	k: 1, otroLado: false, aro: null, estallido: 0, onda: null, chispas: null, aplastado: 0,
};

function libre(
	ahora: number,
	identifica = 1,
	segPorRep = 3,
	anterior: CuadroRitmo | null = null,
) {
	return cuadroDeSerie({
		ahora, tipo: 'libre', compas: null, inicioLibre: 0, segPorRep, identifica,
		anterior, memoria: nuevaMemoriaReloj(),
	});
}

describe('la demostración de la figura', () => {
	it('recorre cuatro tramos y termina en reposo', () => {
		expect(posturaDemostracion(0, {})).toBe(0);
		expect(posturaDemostracion(1100, {})).toBe(1);
		expect(posturaDemostracion(2200, {})).toBe(0);
		expect(posturaDemostracion(3300, {})).toBe(1);
		expect(posturaDemostracion(4400, {})).toBeNull();
	});

	it('la figura quieta va de un extremo al otro en un segundo', () => {
		expect(posturaDemostracion(0, { quieta: true })).toBe(0);
		expect(posturaDemostracion(500, { quieta: true })).toBeCloseTo(0.5, 6);
		expect(posturaDemostracion(1000, { quieta: true })).toBeNull();
	});
});

describe('un gesto de la figura que espera', () => {
	it('va al gesto y vuelve en 1400 ms con la curva suave', () => {
		expect(posturaDemostracion(0, { gesto: 1 })).toBe(0);
		expect(posturaDemostracion(350, { gesto: 1 })).toBeCloseTo(0.5, 6);
		expect(posturaDemostracion(700, { gesto: 1 })).toBe(1);
		expect(posturaDemostracion(1050, { gesto: 1 })).toBeCloseTo(0.5, 6);
		expect(posturaDemostracion(1399, { gesto: 1 })).toBeLessThan(0.001);
		expect(posturaDemostracion(1400, { gesto: 1 })).toBeNull();
	});

	it('el saludo va y vuelve dos veces en 2800 ms', () => {
		expect(posturaDemostracion(700, { gesto: 2 })).toBe(1);
		expect(posturaDemostracion(1400, { gesto: 2 })).toBeCloseTo(0, 6);
		expect(posturaDemostracion(2100, { gesto: 2 })).toBe(1);
		expect(posturaDemostracion(2799, { gesto: 2 })).toBeLessThan(0.001);
		expect(posturaDemostracion(2800, { gesto: 2 })).toBeNull();
	});

	it('msVuelta acorta la vuelta del gesto y vale 1400 si falta', () => {
		expect(msVueltaDe(undefined)).toBe(1400);
		expect(msVueltaDe({ msVuelta: 700 })).toBe(700);
		expect(posturaDemostracion(0, { gesto: 1, msVuelta: 700 })).toBe(0);
		expect(posturaDemostracion(350, { gesto: 1, msVuelta: 700 })).toBe(1);
		expect(posturaDemostracion(699, { gesto: 1, msVuelta: 700 })).toBeLessThan(0.001);
		expect(posturaDemostracion(700, { gesto: 1, msVuelta: 700 })).toBeNull();
	});
});

describe('el ciclo libre de la figura', () => {
	it('vuelve a la postura inicial al cumplirse los segundos por repetición', () => {
		const inicio = libre(0).cuadro!;
		const mitad = libre(1500).cuadro!;
		const fin = libre(3000).cuadro!;
		expect(inicio.k).toBe(1);
		expect(mitad.k).toBe(0);
		expect(fin.k).toBeCloseTo(1, 6);
		expect(libre(4500).cuadro!.k).toBeCloseTo(0, 6);
		expect(libre(1500, 0).cuadro!.k).toBe(1);
	});

	it('no pone aro, estallido, onda, chispas ni aplastado', () => {
		for (const cuadro of [libre(0).cuadro!, libre(1500).cuadro!, libre(3000).cuadro!]) {
			expect(cuadro.aro).toBeNull();
			expect(cuadro.estallido).toBe(0);
			expect(cuadro.onda).toBeNull();
			expect(cuadro.chispas).toBeNull();
			expect(cuadro.aplastado).toBe(0);
		}
	});

	it('cuenta desde que entra y no desde el compás que sigue sonando', () => {
		const golpes = partituraDeRitmo(1, 2);
		const entrada = {
			ahora: 2000, tipo: 'libre' as const,
			compas: { ceroMs: 0, golpes }, inicioLibre: 2000, segPorRep: 2,
			identifica: 1, anterior: null, memoria: nuevaMemoriaReloj(),
		};
		expect(cuadroDeSerie(entrada).cuadro!.k).toBe(1);
		expect(cuadroDeSerie({ ...entrada, ahora: 3000 }).cuadro!.k).toBe(0);
	});
});

describe('el compás de la serie con golpes', () => {
	it('sin compás conserva la postura y quita los impactos', () => {
		const anterior: CuadroRitmo = {
			k: 0.4, otroLado: false, aro: 0.5, estallido: 1, onda: 0.2, chispas: 0.3,
			aplastado: 0.4,
		};
		const resultado = cuadroDeSerie({
			ahora: 16, tipo: 'ritmo', compas: null, inicioLibre: 0, segPorRep: 3,
			identifica: 1, anterior, memoria: nuevaMemoriaReloj(),
		});
		expect(resultado.cuadro).toEqual({
			k: 0.4, otroLado: false, aro: null, estallido: 0, onda: null, chispas: null,
			aplastado: 0,
		});
	});

	it('al cambiar el cero del compás interpola desde la postura anterior en 200 ms', () => {
		const compas = { ceroMs: 1000, golpes: partituraDeRitmo(1, 2) };
		const entrada = (ahora: number, anterior: CuadroRitmo | null, memoria = nuevaMemoriaReloj()) => ({
			ahora, tipo: 'ritmo' as const, compas, inicioLibre: 0, segPorRep: 2,
			identifica: 1, anterior, memoria,
		});
		const primero = cuadroDeSerie(entrada(1000, REPOSO));
		expect(primero.cuadro!.k).toBe(1);
		const medio = cuadroDeSerie(entrada(1100, primero.cuadro, primero.memoria));
		expect(medio.cuadro!.k).toBeCloseTo(0.5, 3);
		const final = cuadroDeSerie(entrada(1200, medio.cuadro, medio.memoria));
		expect(final.cuadro!.k).toBeCloseTo(0, 3);
		expect(final.memoria.transicion).toBeNull();
	});
});
