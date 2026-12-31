// Las comprobaciones geométricas del personaje aplicadas a la pose de
// reposo de Cali, más el dibujo de FiguraEjercicio a partir de su id.

// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { FIGURAS, dePie, type Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { personaje } from './personaje';
import {
	CALI_DE_PIE_ID, CALI_REPOSO_ID, CALI_PIE_ANTEOJOS_ID, CALI_PIE_MIRAR_ID,
	CALI_PIE_ESTIRAR_ID, CALI_PIE_RESPIRAR_ID, CALI_PIE_PESO_ID, CALI_PIE_SALUDAR_ID,
	CALI_PIE_MUSCULOS_ID,
	CALI_SENTADO_ANTEOJOS_ID, CALI_SENTADO_MIRAR_ID, CALI_SENTADO_ESTIRAR_ID,
	CALI_SENTADO_RESPIRAR_ID, GESTOS_PIE, GESTOS_SENTADO, POSICIONES_CALI,
} from './poses-cali';
import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

type Esqueleto = ReturnType<typeof esqueleto>;

const f = POSICIONES_CALI[CALI_REPOSO_ID]!;
const z = esqueleto(f, 1);

function producto(a: Punto, b: Punto): number {
	return a[0] * b[0] + a[1] * b[1];
}

function enMarco(p: ReturnType<typeof personaje>, punto: Punto): Punto {
	const dx = punto[0] - z.cabeza[0];
	const dy = punto[1] - z.cabeza[1];
	return [
		dx * p.adelante[0] + dy * p.adelante[1],
		dx * p.arriba[0] + dy * p.arriba[1],
	];
}

function puntosDelLente(p: ReturnType<typeof personaje>): Punto[] {
	if (p.lente.tipo !== 'perfil') throw new Error('la pose de reposo es de perfil');
	return [...p.lente.contorno, ...p.lente.reflejo, ...p.lente.patilla];
}

function todosLosPuntos(esqueletoActual: Esqueleto): Punto[] {
	return [
		esqueletoActual.c,
		esqueletoActual.hombro,
		esqueletoActual.cabeza,
		...esqueletoActual.s,
		...esqueletoActual.brazos.flat(),
		...esqueletoActual.piernas.flat(),
	];
}

describe('la pose de reposo de Cali', () => {
	it('no entra en FIGURAS: el catálogo sigue teniendo una entrada por ejercicio', () => {
		const catalogo = catalogoRaw as { ejercicios: { id: string }[] };
		expect(Object.keys(FIGURAS)).toHaveLength(catalogo.ejercicios.length);
		expect(FIGURAS[CALI_REPOSO_ID]).toBeUndefined();
		expect(POSICIONES_CALI[CALI_REPOSO_ID]).toBe(f);
	});

	it('la mirada vale 1 y la cara mira hacia donde miran las piernas', () => {
		const p = personaje(z, f);
		expect([1, -1]).toContain(p.mirada);
		expect(p.mirada).toBe(1);
		expect(Math.sign(p.adelante[0])).toBe(p.mirada);
		expect(z.piernas[0]![3]![0]).toBeGreaterThan(z.piernas[0]![2]![0]);
	});

	it('la vincha cruza la cabeza perpendicular al cuello y cabe en el cráneo', () => {
		const p = personaje(z, f);
		const trazo: Punto = [p.vincha[1][0] - p.vincha[0][0], p.vincha[1][1] - p.vincha[0][1]];
		const cuello: Punto = [z.cabeza[0] - z.hombro[0], z.cabeza[1] - z.hombro[1]];
		expect(Math.abs(producto(trazo, cuello))).toBeLessThan(0.01);
		for (const extremo of p.vincha) {
			const distancia = Math.hypot(extremo[0] - z.cabeza[0], extremo[1] - z.cabeza[1]);
			expect(distancia).toBeLessThanOrEqual(ESTILO_PERSONAJE.radioCabeza + 0.2);
		}
	});

	it('los anteojos no tocan la vincha ni su filete', () => {
		const p = personaje(z, f);
		const limite = ESTILO_PERSONAJE.vincha.subida
			- ESTILO_PERSONAJE.vincha.grosorFilete / 2 - 0.2;
		for (const q of puntosDelLente(p)) {
			expect(enMarco(p, q)[1]).toBeLessThan(limite);
		}
	});

	it('nada del personaje sale del cuadro de la tarima', () => {
		const alturas = [z.c[1], z.hombro[1], z.cabeza[1]];
		for (const p of z.s) alturas.push(p[1]);
		for (const brazo of z.brazos) for (const p of brazo) alturas.push(p[1]);
		for (const pierna of z.piernas) for (const p of pierna) alturas.push(p[1]);
		for (const e of f.e) if (e.tipo === 'linea') alturas.push(...e.d.map((p) => p[1]));
		const arriba = Math.max(Math.min(...alturas) - 10, 0);
		for (const p of todosLosPuntos(z)) {
			expect(p[0]).toBeGreaterThanOrEqual(0);
			expect(p[0]).toBeLessThanOrEqual(100);
			expect(p[1]).toBeGreaterThanOrEqual(arriba);
			expect(p[1]).toBeLessThanOrEqual(100);
		}
	});

	it('está sentado con el tronco a 70 grados del piso y la cabeza erguida', () => {
		const tronco = Math.abs((Math.atan2(z.hombro[1] - z.c[1], z.hombro[0] - z.c[0]) * 180) / Math.PI);
		expect(Math.min(tronco, 180 - tronco)).toBeCloseTo(70, 0);
		expect(z.hombro[0]).toBeLessThan(z.c[0]);
		expect(z.cabeza[0]).toBeCloseTo(z.hombro[0], 1);
		expect(z.cabeza[1]).toBeLessThan(z.hombro[1]);
	});

	it('está sentado: caderas y manos en el piso, piernas estiradas al frente', () => {
		expect(z.c[1]).toBeGreaterThanOrEqual(85);
		expect(z.piernas[0]![2]![1]).toBeGreaterThanOrEqual(87);
		expect(z.brazos[0]![2]![1]).toBeGreaterThanOrEqual(87);
		expect(z.brazos[0]![2]![0]).toBeLessThan(z.c[0]);
		expect(z.piernas[0]![2]![0]).toBeGreaterThan(z.c[0]);
		expect(z.hombro[0]).toBeLessThan(z.c[0]);
	});
});

describe('la postura de espera de pie de Kin', () => {
	it('es la postura de pie del catálogo, sin gesto y con las dos posturas iguales', () => {
		const figura = POSICIONES_CALI[CALI_DE_PIE_ID]!;
		expect(figura.a).toEqual(dePie(50));
		expect(figura.b).toBe(figura.a);
		expect(figura.quieta).toBe(true);
		expect(figura.gesto).toBeUndefined();
	});
});

describe('los gestos de pie de Kin', () => {
	it('todos arrancan en la postura de espera y vuelven una vez, salvo el saludo y los músculos', () => {
		for (const id of GESTOS_PIE) {
			expect(POSICIONES_CALI[id]!.a).toEqual(dePie(50));
			const dosVueltas = id === CALI_PIE_SALUDAR_ID || id === CALI_PIE_MUSCULOS_ID;
			expect(POSICIONES_CALI[id]!.gesto).toBe(dosVueltas ? 2 : 1);
		}
	});

	it('al acomodarse los anteojos, una mano queda a la altura de la cabeza y cerca de ella', () => {
		const z = esqueleto(POSICIONES_CALI[CALI_PIE_ANTEOJOS_ID]!, 1);
		const manos = z.brazos.map((brazo) => brazo[2]!);
		expect(manos.some((mano) =>
			Math.abs(mano[1] - z.cabeza[1]) <= 5
			&& Math.hypot(mano[0] - z.cabeza[0], mano[1] - z.cabeza[1])
				<= ESTILO_PERSONAJE.radioCabeza)).toBe(true);
	});

	it('al mirar arriba, la cara mira arriba y el cuello se inclina hacia atrás', () => {
		const figura = POSICIONES_CALI[CALI_PIE_MIRAR_ID]!;
		expect(figura.cara).toBe('arriba');
		const espera = esqueleto(figura, 0);
		const gesto = esqueleto(figura, 1);
		expect(gesto.cabeza[0]).toBeLessThan(espera.cabeza[0]);
	});

	it('al estirarse, las dos manos quedan por encima de la cabeza', () => {
		const z = esqueleto(POSICIONES_CALI[CALI_PIE_ESTIRAR_ID]!, 1);
		for (const brazo of z.brazos) {
			expect(brazo[2]![1]).toBeLessThan(z.cabeza[1] - ESTILO_PERSONAJE.radioCabeza);
		}
	});

	it('al respirar hondo, el tronco se endereza unos grados y las manos no se mueven', () => {
		const figura = POSICIONES_CALI[CALI_PIE_RESPIRAR_ID]!;
		expect(figura.b.t).toBeGreaterThan(figura.a.t);
		expect(figura.b.t - figura.a.t).toBeLessThanOrEqual(8);
		expect(figura.b.m).toEqual(figura.a.m);
	});

	it('al cambiar el peso de pierna, la cadera se corre hacia un pie', () => {
		const figura = POSICIONES_CALI[CALI_PIE_PESO_ID]!;
		expect(figura.b.c[0]).toBeGreaterThan(figura.a.c[0] + 1);
		expect(figura.b.p).toEqual(figura.a.p);
	});

	it('al saludar, una mano sube por encima del hombro y lejos de la cabeza', () => {
		const figura = POSICIONES_CALI[CALI_PIE_SALUDAR_ID]!;
		expect(figura.gesto).toBe(2);
		const z = esqueleto(figura, 1);
		const mano = z.brazos.map((brazo) => brazo[2]!).find((p) => p[1] < z.hombro[1]);
		expect(mano).toBeDefined();
		expect(Math.hypot(mano![0] - z.cabeza[0], mano![1] - z.cabeza[1])).toBeGreaterThan(12);
	});

	it('al mostrar los músculos, los dos codos quedan a la altura de los hombros y las manos por encima', () => {
		expect(GESTOS_PIE).toContain(CALI_PIE_MUSCULOS_ID);
		const figura = POSICIONES_CALI[CALI_PIE_MUSCULOS_ID]!;
		expect(figura.gesto).toBe(2);
		const z = esqueleto(figura, 1);
		for (const brazo of z.brazos) {
			expect(Math.abs(brazo[1]![1] - z.hombro[1])).toBeLessThanOrEqual(1);
			expect(brazo[2]![1]).toBeLessThan(brazo[1]![1]);
		}
	});
});

describe('los gestos sentados de Kin', () => {
	it('todos arrancan en la postura de reposo', () => {
		for (const id of GESTOS_SENTADO) {
			expect(POSICIONES_CALI[id]!.a).toBe(POSICIONES_CALI[CALI_REPOSO_ID]!.a);
			expect(POSICIONES_CALI[id]!.gesto).toBe(1);
		}
	});

	it('al acomodarse los anteojos, una mano queda a la altura de la cabeza y cerca de ella', () => {
		const z = esqueleto(POSICIONES_CALI[CALI_SENTADO_ANTEOJOS_ID]!, 1);
		const manos = z.brazos.map((brazo) => brazo[2]!);
		expect(manos.some((mano) =>
			Math.abs(mano[1] - z.cabeza[1]) <= 5
			&& Math.hypot(mano[0] - z.cabeza[0], mano[1] - z.cabeza[1])
				<= ESTILO_PERSONAJE.radioCabeza)).toBe(true);
	});

	it('al mirar arriba, la cara mira arriba y el cuello se inclina hacia atrás', () => {
		const figura = POSICIONES_CALI[CALI_SENTADO_MIRAR_ID]!;
		expect(figura.cara).toBe('arriba');
		const espera = esqueleto(figura, 0);
		const gesto = esqueleto(figura, 1);
		expect(gesto.cabeza[0]).toBeLessThan(espera.cabeza[0]);
	});

	it('al estirarse, las dos manos quedan por encima de la cabeza', () => {
		const z = esqueleto(POSICIONES_CALI[CALI_SENTADO_ESTIRAR_ID]!, 1);
		for (const brazo of z.brazos) {
			expect(brazo[2]![1]).toBeLessThan(z.cabeza[1] - ESTILO_PERSONAJE.radioCabeza);
		}
	});

	it('al respirar hondo, el tronco se endereza unos grados y las manos no se mueven', () => {
		const figura = POSICIONES_CALI[CALI_SENTADO_RESPIRAR_ID]!;
		expect(figura.a.t - figura.b.t).toBeGreaterThan(0);
		expect(figura.a.t - figura.b.t).toBeLessThanOrEqual(8);
		expect(figura.b.m).toEqual(figura.a.m);
	});
});

describe('FiguraEjercicio dibuja la pose de reposo por su id', () => {
	it('dibuja la cabeza en la altura del esqueleto de reposo', () => {
		const instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: CALI_REPOSO_ID, panel: true, tamano: '10rem' },
		});
		flushSync();
		const svg = document.querySelector('svg')!;
		expect(svg).not.toBeNull();
		expect(svg.getAttribute('aria-hidden')).toBe('true');
		const cabeza = svg.querySelector('.cab')!;
		expect(cabeza).not.toBeNull();
		expect(Number(cabeza.getAttribute('cy'))).toBeCloseTo(z.cabeza[1], 1);
		unmount(instancia);
	});

	it('un id que no está en ninguna colección no dibuja nada', () => {
		const instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'no-existe', panel: true, tamano: '10rem' },
		});
		flushSync();
		expect(document.querySelector('svg')).toBeNull();
		unmount(instancia);
	});
});
