import { describe, it, expect } from 'vitest';
import { esqueleto } from './esqueleto';
import { personaje } from './personaje';
import { esqueletoGirado, personajeGirado, vueltaDe } from './giro';
import { idDeGesto } from './gestos-kin';
import { POSICIONES_KIN } from './poses-kin';
import type { Punto } from './figuras';

const FIGURA = POSICIONES_KIN[idDeGesto('perdido', 'girar')]!;
const K = [0, 0.5, 1];

function puntosDeEsqueleto(z: ReturnType<typeof esqueleto>): Punto[] {
	return [z.cadera, z.hombro, z.cabeza, ...z.hombros, ...z.brazos.flat(), ...z.piernas.flat()];
}

describe('el giro de Kin', () => {
	it('con 0 grados cada punto del esqueleto es el original', () => {
		for (const k of K) {
			const original = esqueleto(FIGURA, k);
			const girado = esqueletoGirado(original, vueltaDe(0));
			expect(puntosDeEsqueleto(girado), `k=${k}`).toEqual(puntosDeEsqueleto(original));
		}
	});

	it('con 180 grados cada x queda en espejo respecto del tobillo de la pierna 0 y cada y no cambia', () => {
		for (const k of K) {
			const original = esqueleto(FIGURA, k);
			const eje = original.piernas[0]![2]![0];
			const girado = esqueletoGirado(original, vueltaDe(180));
			const base = puntosDeEsqueleto(original);
			const puntos = puntosDeEsqueleto(girado);
			for (const [i, p] of puntos.entries()) {
				expect(p[0], `k=${k} punto ${i} x`).toBeCloseTo(2 * eje - base[i]![0], 6);
				expect(p[1], `k=${k} punto ${i} y`).toBeCloseTo(base[i]![1], 6);
			}
		}
	});

	it('de 0 a 180 de a un grado ningún punto del esqueleto ni de la cabeza salta más de 0.3', () => {
		for (const k of K) {
			const z = esqueleto(FIGURA, k);
			const p = personaje(z, FIGURA);
			let anterior: Punto[] | null = null;
			for (let grados = 0; grados <= 180; grados += 1) {
				const v = vueltaDe(grados);
				const zg = esqueletoGirado(z, v);
				const cg = personajeGirado(p, z, v);
				const puntos = [
					...puntosDeEsqueleto(zg),
					cg.centro,
					cg.puntaTrasera,
					...cg.cintas.flatMap((c) => [c.control, c.fin]),
				];
				if (anterior !== null) {
					for (const [i, punto] of puntos.entries()) {
						const antes = anterior[i]!;
						const salto = Math.hypot(punto[0] - antes[0], punto[1] - antes[1]);
						expect(salto, `k=${k} punto ${i} en ${grados} grados`).toBeLessThanOrEqual(0.3);
					}
				}
				anterior = puntos;
			}
		}
	});

	it('con 0 y 180 grados se ve la cara y no el nudo; con 90 es al revés', () => {
		for (const k of K) {
			const z = esqueleto(FIGURA, k);
			const p = personaje(z, FIGURA);
			for (const grados of [0, 180]) {
				const girada = personajeGirado(p, z, vueltaDe(grados));
				expect(girada.cara, `k=${k} ${grados} grados`).not.toBeNull();
				expect(girada.nudo, `k=${k} ${grados} grados`).toBeNull();
			}
			const mitad = personajeGirado(p, z, vueltaDe(90));
			expect(mitad.cara, `k=${k} 90 grados`).toBeNull();
			expect(mitad.nudo, `k=${k} 90 grados`).not.toBeNull();
			expect(mitad.cintas, `k=${k} 90 grados`).toHaveLength(2);
		}
	});
});
