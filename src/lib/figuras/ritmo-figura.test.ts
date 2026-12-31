// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { partituraDeRitmo, partituraDeTiempo } from '$lib/sonido/partitura';
import { cuadroRitmo } from './ritmo-figura';
import { respuesta } from './curvas';

describe('la figura al ritmo de las repeticiones', () => {
	for (const [nombre, golpes] of [
		['tres repeticiones de tres segundos', partituraDeRitmo(3, 3)],
		['dos repeticiones de seis segundos', partituraDeRitmo(2, 6)],
	] as const) {
		it(`${nombre}: la postura sigue a los golpes y el aro y el estallido al bombo`, () => {
			const bombos = golpes.filter((g) => g.tipo === 'bombo');
			const mitades = golpes.filter((g) => g.tipo === 'caja');
			expect(bombos.length).toBeGreaterThan(0);
			expect(mitades.length).toBeGreaterThan(0);

			for (const b of bombos) {
				const cuadro = cuadroRitmo(b.ms, golpes, 'ritmo', 1);
				expect(cuadro.k, `postura en el bombo de ${b.ms} ms`).toBe(0);
				expect(cuadro.estallido, `estallido en el bombo de ${b.ms} ms`).toBe(1);
				expect(cuadro.aro, `aro en el bombo de ${b.ms} ms`).toBe(1);
			}
			for (const m of mitades) {
				const cuadro = cuadroRitmo(m.ms, golpes, 'ritmo', 1);
				expect(cuadro.k, `postura en la caja de ${m.ms} ms`).toBe(1);
				expect(cuadro.aro, `aro en la caja de ${m.ms} ms`).toBeNull();
				expect(cuadro.estallido, `estallido en la caja de ${m.ms} ms`).toBe(0);
			}

			for (const b of bombos) {
				expect(cuadroRitmo(b.ms + 300, golpes, 'ritmo', 1).estallido).toBe(0);
			}

			const anterior = cuadroRitmo(0, golpes, 'ritmo', 1);
			expect(anterior.k).toBe(0);
			expect(anterior.aro).toBeNull();
			for (const [i, b] of bombos.entries()) {
				const anterior = i === 0 ? golpes[0]!.ms : bombos[i - 1]!.ms;
				const inicioDelAro = b.ms - (b.ms - anterior) * 0.4;
				const lejano = cuadroRitmo(inicioDelAro - 10, golpes, 'ritmo', 1);
				const cercano = cuadroRitmo(inicioDelAro + 10, golpes, 'ritmo', 1);
				expect(lejano.aro, `aro antes de ${b.ms} ms`).toBeNull();
				expect(cercano.aro, `aro acercándose a ${b.ms} ms`).toBeGreaterThan(0);
				expect(cercano.aro!).toBeLessThan(1);
			}

			let previo = cuadroRitmo(0, golpes, 'ritmo', 1).k;
			for (let t = 10; t <= bombos.at(-1)!.ms; t += 10) {
				const actual = cuadroRitmo(t, golpes, 'ritmo', 1).k;
				expect(Math.abs(actual - previo), `salto de la postura en ${t} ms`).toBeLessThan(0.1);
				previo = actual;
			}
			expect(cuadroRitmo(bombos.at(-1)!.ms + 1000, golpes, 'ritmo', 1).k).toBe(0);
		});
	}

	it('la postura de los suaves no cambia el ritmo de la repetición larga', () => {
		const golpes = partituraDeRitmo(2, 6);
		const suaves = golpes.filter((g) => g.tipo === 'caja-suave');
		for (const s of suaves) {
			const cuadro = cuadroRitmo(s.ms, golpes, 'ritmo', 1);
			expect(cuadro.estallido, `estallido en el suave de ${s.ms} ms`).toBe(0);
			expect(cuadro.k).toBeGreaterThan(0);
			expect(cuadro.k).toBeLessThan(1);
			if (cuadro.aro !== null) expect(cuadro.aro).toBeLessThan(1);
		}
	});
});

describe('la figura en la serie por tiempo', () => {
	it('entra en la postura en 600 ms y después respira sin apartarse más del 8 %', () => {
		const golpes = partituraDeTiempo(10);
		expect(cuadroRitmo(0, golpes, 'sostener', 0).k).toBe(1);
		expect(cuadroRitmo(600, golpes, 'sostener', 0).k).toBe(0);
		for (let t = 610; t <= 12_000; t += 10) {
			expect(Math.abs(cuadroRitmo(t, golpes, 'sostener', 0).k), `postura en ${t} ms`)
				.toBeLessThanOrEqual(0.08 + 1e-9);
		}

		const bombos = golpes.filter((g) => g.tipo === 'bombo');
		for (const b of bombos) {
			expect(cuadroRitmo(b.ms, golpes, 'sostener', 0).estallido, `estallido en ${b.ms} ms`).toBe(1);
			expect(cuadroRitmo(b.ms - 600, golpes, 'sostener', 0).aro).toBe(0);
			expect(cuadroRitmo(b.ms, golpes, 'sostener', 0).aro).toBe(1);
		}
		expect(cuadroRitmo(0, golpes, 'sostener', 0).estallido).toBe(0);
	});

	it('la imagen de la curva de respuesta baja del golpe a cero en 300 ms', () => {
		const golpes = partituraDeTiempo(10);
		const bombo = golpes.find((g) => g.tipo === 'bombo')!.ms;
		const valores = [0, 50, 150, 250, 300].map(
			(desde) => cuadroRitmo(bombo + desde, golpes, 'sostener', 1).estallido,
		);
		expect(valores[0]).toBe(1);
		expect(valores.at(-1)).toBe(0);
		for (let i = 1; i < valores.length; i += 1) {
			expect(valores[i]!).toBeLessThan(valores[i - 1]!);
		}
	});

	it('el vaivén llega al 8 % a los dos segundos y no salta al cerrar el ciclo', () => {
		const golpes = partituraDeTiempo(20);
		let previo = cuadroRitmo(600, golpes, 'sostener', 1).k;
		for (let t = 610; t <= 19_000; t += 10) {
			const actual = cuadroRitmo(t, golpes, 'sostener', 1).k;
			expect(Math.abs(actual - previo), `salto del vaivén en ${t} ms`).toBeLessThan(0.01);
			previo = actual;
		}
		expect(cuadroRitmo(2600, golpes, 'sostener', 1).k).toBeCloseTo(0.92, 3);
		expect(cuadroRitmo(4600, golpes, 'sostener', 1).k).toBeCloseTo(1, 3);
	});
});

describe('la curva compartida con el estallido', () => {
	it('va de 0 a 1 sin salirse y no baja', () => {
		expect(respuesta(0)).toBe(0);
		expect(respuesta(1)).toBe(1);
		let previo = 0;
		for (let u = 0.05; u <= 1; u += 0.05) {
			const actual = respuesta(u);
			expect(actual).toBeGreaterThanOrEqual(previo);
			expect(actual).toBeLessThanOrEqual(1);
			previo = actual;
		}
		expect(respuesta(0.5)).toBeGreaterThan(0.5);
	});
});
