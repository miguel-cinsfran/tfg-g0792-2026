// Los datos del modelo y el cálculo puro se comprueban contra el catálogo
// real: una figura que falte se nombra por su id.

import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { FIGURAS } from './figuras';
import type { Postura, Punto } from './figuras';
import { esqueleto, LARGO, mezcla } from './esqueleto';
import { POSICIONES_KIN } from './poses-kin';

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
	it('de figuras importa solo tipos', () => {
		const codigo = readFileSync('src/lib/figuras/esqueleto.ts', 'utf-8');
		const importaciones = codigo.match(/^import\s+.*from '\.\/figuras';$/gm) ?? [];
		expect(importaciones.length).toBeGreaterThan(0);
		for (const importacion of importaciones) {
			expect(importacion).toMatch(/^import type\b/);
		}
	});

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

	function angulo(a: Punto, b: Punto, c: Punto): number {
		const u: Punto = [a[0] - b[0], a[1] - b[1]];
		const v: Punto = [c[0] - b[0], c[1] - b[1]];
		const coseno = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
		return (Math.acos(Math.max(-1, Math.min(1, coseno))) * 180) / Math.PI;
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
					distancia(z.cadera, z.hombro), LARGO.tronco, `${id} k=${k} tronco`,
				);
				esperarHueso(
					distancia(z.hombro, z.cabeza), LARGO.cabeza, `${id} k=${k} cabeza`,
				);
				const a = figura.medio && k > 0.5 ? figura.medio : figura.inicio;
				const b = figura.medio && k <= 0.5 ? figura.medio : figura.llegada;
				const paso = figura.medio ? (k <= 0.5 ? k * 2 : (k - 0.5) * 2) : k;
				const factorDe = (p: Postura, i: number): number =>
					Array.isArray(p.brazo) ? p.brazo[i]! : p.brazo ?? 1;
				for (const [i, brazo] of z.brazos.entries()) {
					const factor = mezcla(factorDe(a, i), factorDe(b, i), paso);
					const antebrazo = (i === 0 && figura.lateral
						? LARGO.antebrazo
						: LARGO.antebrazo * (figura.escorzo?.antebrazo ?? 1)) * factor;
					esperarHueso(
						distancia(brazo[0], brazo[1]), LARGO.brazo * factor,
						`${id} k=${k} brazo ${i}`,
					);
					esperarHueso(
						distancia(brazo[1], brazo[2]), antebrazo, `${id} k=${k} antebrazo ${i}`,
					);
				}
				for (const [i, pierna] of z.piernas.entries()) {
					esperarHueso(
						distancia(pierna[0], pierna[1]), LARGO.muslo, `${id} k=${k} muslo ${i}`,
					);
					esperarHueso(
						distancia(pierna[1], pierna[2]), LARGO.pierna * (figura.escorzo?.pierna ?? 1),
						`${id} k=${k} pierna ${i}`,
					);
				}
			}
		}
	});

	it('con pivote la cadera conserva el radio y el cuerpo recto sigue recto a mitad de camino', () => {
		const rectos = ['001', '002', '004', '020', '022'];
		for (const [id, f] of Object.entries(FIGURAS)) {
			if (!f.pivote) continue;
			const radioA = distancia(f.inicio.cadera, f.pivote);
			const radioB = distancia(f.llegada.cadera, f.pivote);
			for (const k of [0, 0.25, 0.5, 0.75, 1]) {
				const z = esqueleto(f, k);
				const radio = distancia(z.cadera, f.pivote);
				expect(radio, `${id} k=${k} radio`).toBeGreaterThanOrEqual(Math.min(radioA, radioB) - 0.01);
				expect(radio, `${id} k=${k} radio`).toBeLessThanOrEqual(Math.max(radioA, radioB) + 0.01);
				if (k === 0.5 && rectos.some((prefijo) => id.startsWith(`ej-${prefijo}-`))) {
					expect(angulo(z.hombro, z.cadera, z.piernas[0]![1]!), `${id} cuerpo a mitad de camino`)
						.toBeGreaterThanOrEqual(172);
				}
			}
		}
	});

	it('con postura intermedia, en 0, 0,5 y 1 da exactamente las tres posturas', () => {
		for (const [id, f] of Object.entries(FIGURAS)) {
			if (!f.medio) continue;
			for (const [k, postura] of [[0, f.inicio], [0.5, f.medio], [1, f.llegada]] as const) {
				const esperado = esqueleto({
					...f, inicio: postura, llegada: postura, medio: undefined, pivote: undefined,
				}, k);
				expect(esqueleto(f, k), `${id} k=${k}`).toEqual(esperado);
			}
		}
	});

	it('ningún punto del esqueleto salta entre pasos consecutivos', () => {
		const pasos = Array.from({ length: 101 }, (_, i) => Number((i * 0.01).toFixed(2)));
		const puntos = (z: ReturnType<typeof esqueleto>): Punto[] => [
			z.cadera, z.hombro, z.cabeza, ...z.brazos.flat(), ...z.piernas.flat(),
		];
		for (const [id, f] of Object.entries({ ...FIGURAS, ...POSICIONES_KIN })) {
			let anterior = puntos(esqueleto(f, 0));
			for (const k of pasos.slice(1)) {
				const actual = puntos(esqueleto(f, k));
				for (let i = 0; i < actual.length; i++) {
					expect(distancia(anterior[i]!, actual[i]!), `${id} punto ${i} k=${k}`)
						.toBeLessThanOrEqual(3);
				}
				anterior = actual;
			}
		}
	});

	it('sin medio ni pivote, la cadera a mitad de camino es el punto medio exacto', () => {
		for (const [id, f] of Object.entries({ ...FIGURAS, ...POSICIONES_KIN })) {
			if (f.medio || f.pivote) continue;
			const medio: Punto = [(f.inicio.cadera[0] + f.llegada.cadera[0]) / 2, (f.inicio.cadera[1] + f.llegada.cadera[1]) / 2];
			expect(esqueleto(f, 0.5).cadera[0], `${id} x`).toBeCloseTo(medio[0], 9);
			expect(esqueleto(f, 0.5).cadera[1], `${id} y`).toBeCloseTo(medio[1], 9);
		}
	});
});
