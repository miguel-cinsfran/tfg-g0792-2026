// Los datos del modelo y el cálculo puro se comprueban contra el catálogo
// real: una figura que falte se nombra por su id.

import { describe, it, expect } from 'vitest';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { FIGURAS, LARGO } from './figuras';
import type { Punto } from './figuras';
import { esqueleto } from './esqueleto';

const PASOS = [0, 0.25, 0.5, 0.75, 1];

describe('FIGURAS contra el catálogo', () => {
	it('cada id del catálogo tiene figura y no sobra ninguna', () => {
		const ids = (catalogoRaw as { ejercicios: { id: string }[] }).ejercicios
			.map((e) => e.id);
		for (const id of ids) {
			expect(FIGURAS[id], `figura para ${id}`).toBeDefined();
		}
		expect(Object.keys(FIGURAS).sort()).toEqual([...ids].sort());
	});
});

describe('esqueleto', () => {
	function puntosDe(valor: unknown, salida: Punto[]): void {
		if (Array.isArray(valor)) {
			if (valor.length === 2 && valor.every((v) => typeof v === 'number')) {
				salida.push(valor as Punto);
			} else {
				for (const v of valor) puntosDe(v, salida);
			}
			return;
		}
		if (valor !== null && typeof valor === 'object') {
			for (const v of Object.values(valor)) puntosDe(v, salida);
		}
	}

	function distancia(a: Punto, b: Punto): number {
		return Math.hypot(b[0] - a[0], b[1] - a[1]);
	}

	function esperarHueso(medido: number, esperado: number, detalle: string): void {
		expect(Math.abs(medido - esperado), detalle).toBeLessThanOrEqual(0.1);
	}

	it('ningún punto es NaN y cada hueso conserva su largo', () => {
		for (const [id, figura] of Object.entries(FIGURAS)) {
			for (const k of PASOS) {
				const z = esqueleto(figura, k);
				const puntos: Punto[] = [];
				puntosDe(z, puntos);
				for (const p of puntos) {
					expect(
						Number.isFinite(p[0]) && Number.isFinite(p[1]),
						`${id} con k=${k}: punto finito`,
					).toBe(true);
				}
				esperarHueso(
					distancia(z.c, z.hombro), LARGO.tronco, `${id} k=${k} tronco`,
				);
				esperarHueso(
					distancia(z.hombro, z.cabeza), LARGO.cabeza, `${id} k=${k} cabeza`,
				);
				for (const [i, brazo] of z.brazos.entries()) {
					esperarHueso(
						distancia(brazo[0], brazo[1]), LARGO.brazo, `${id} k=${k} brazo ${i}`,
					);
					esperarHueso(
						distancia(brazo[1], brazo[2]), LARGO.antebrazo, `${id} k=${k} antebrazo ${i}`,
					);
				}
				for (const [i, pierna] of z.piernas.entries()) {
					esperarHueso(
						distancia(pierna[0], pierna[1]), LARGO.muslo, `${id} k=${k} muslo ${i}`,
					);
					esperarHueso(
						distancia(pierna[1], pierna[2]), LARGO.pierna, `${id} k=${k} pierna ${i}`,
					);
				}
			}
		}
	});
});
