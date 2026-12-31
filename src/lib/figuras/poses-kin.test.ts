// Las comprobaciones geométricas del personaje aplicadas a la pose de
// reposo de Kin, más el dibujo de FiguraEjercicio a partir de su id.

// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { FIGURAS, dePie, type Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { personaje } from './personaje';
import {
	entradasDe, GESTOS_BALDOSAS, GESTOS_CUERDA, GESTOS_LECTURA,
	GESTOS_PIE, GESTOS_PERDIDO, GESTOS_SENTADO, idDeGesto, type PosturaKin,
} from './gestos-kin';
import {
	KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_FESTEJO_ID, KIN_LECTURA_ID,
	KIN_PERDIDO_ID, KIN_REPOSO_ID, POSICIONES_KIN,
} from './poses-kin';
import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

type Esqueleto = ReturnType<typeof esqueleto>;

const f = POSICIONES_KIN[KIN_REPOSO_ID]!;
const z = esqueleto(f, 1);

function producto(a: Punto, b: Punto): number {
	return a[0] * b[0] + a[1] * b[1];
}

function enMarco(p: ReturnType<typeof personaje>, punto: Punto): Punto {
	const dx = punto[0] - p.centro[0];
	const dy = punto[1] - p.centro[1];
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
		esqueletoActual.cadera,
		esqueletoActual.hombro,
		esqueletoActual.cabeza,
		...esqueletoActual.hombros,
		...esqueletoActual.brazos.flat(),
		...esqueletoActual.piernas.flat(),
	];
}

describe('la pose de reposo de Kin', () => {
	it('no entra en FIGURAS: el catálogo sigue teniendo una entrada por ejercicio', () => {
		const catalogo = catalogoRaw as { ejercicios: { id: string }[] };
		expect(Object.keys(FIGURAS)).toHaveLength(catalogo.ejercicios.length);
		expect(FIGURAS[KIN_REPOSO_ID]).toBeUndefined();
		expect(POSICIONES_KIN[KIN_REPOSO_ID]).toBe(f);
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
			const distancia = Math.hypot(extremo[0] - p.centro[0], extremo[1] - p.centro[1]);
			expect(distancia).toBeLessThanOrEqual(ESTILO_PERSONAJE.radioCabeza + 0.2);
		}
	});

	it('los anteojos no tocan la vincha ni su filete', () => {
		const p = personaje(z, f);
		const limite = (ESTILO_PERSONAJE.cabeza.alturaVincha
			- ESTILO_PERSONAJE.vincha.banda - 0.02) * ESTILO_PERSONAJE.radioCabeza;
		for (const q of puntosDelLente(p)) {
			expect(enMarco(p, q)[1]).toBeLessThan(limite);
		}
	});

	it('nada del personaje sale del cuadro de la tarima', () => {
		const alturas = [z.cadera[1], z.hombro[1], z.cabeza[1]];
		for (const p of z.hombros) alturas.push(p[1]);
		for (const brazo of z.brazos) for (const p of brazo) alturas.push(p[1]);
		for (const pierna of z.piernas) for (const p of pierna) alturas.push(p[1]);
		for (const e of f.entorno) if (e.tipo === 'linea') alturas.push(...e.d.map((p) => p[1]));
		const arriba = Math.max(Math.min(...alturas) - 10, 0);
		for (const p of todosLosPuntos(z)) {
			expect(p[0]).toBeGreaterThanOrEqual(0);
			expect(p[0]).toBeLessThanOrEqual(100);
			expect(p[1]).toBeGreaterThanOrEqual(arriba);
			expect(p[1]).toBeLessThanOrEqual(100);
		}
	});

	it('está sentado con el tronco a 70 grados del piso y la cabeza erguida', () => {
		const tronco = Math.abs((Math.atan2(z.hombro[1] - z.cadera[1], z.hombro[0] - z.cadera[0]) * 180) / Math.PI);
		expect(Math.min(tronco, 180 - tronco)).toBeCloseTo(70, 0);
		expect(z.hombro[0]).toBeLessThan(z.cadera[0]);
		expect(z.cabeza[0]).toBeCloseTo(z.hombro[0], 1);
		expect(z.cabeza[1]).toBeLessThan(z.hombro[1]);
	});

	it('está sentado: caderas y manos en el piso, piernas estiradas al frente', () => {
		expect(z.cadera[1]).toBeGreaterThanOrEqual(85);
		expect(z.piernas[0]![2]![1]).toBeGreaterThanOrEqual(87 - 0.1);
		expect(z.brazos[0]![2]![1]).toBeGreaterThanOrEqual(87);
		expect(z.brazos[0]![2]![0]).toBeLessThan(z.cadera[0]);
		expect(z.piernas[0]![2]![0]).toBeGreaterThan(z.cadera[0]);
		expect(z.hombro[0]).toBeLessThan(z.cadera[0]);
	});
});

describe('la postura de espera de pie de Kin', () => {
	it('es la postura de pie del catálogo, sin gesto y con las dos posturas iguales', () => {
		const figura = POSICIONES_KIN[KIN_DE_PIE_ID]!;
		expect(figura.inicio).toEqual(dePie(50));
		expect(figura.llegada).toBe(figura.inicio);
		expect(figura.quieta).toBe(true);
		expect(figura.gesto).toBeUndefined();
	});
});

describe('los gestos de pie de Kin', () => {
	it('vuelven una vez, salvo los seis gestos de dos vueltas', () => {
		const dosVueltas: string[] = [
			idDeGesto('pie', 'saludar'), idDeGesto('pie', 'musculos'),
			idDeGesto('pie', 'ritmo'), idDeGesto('pie', 'golpe'),
			idDeGesto('pie', 'saltitos'), idDeGesto('pie', 'marcha'),
		];
		for (const id of GESTOS_PIE) {
			expect(POSICIONES_KIN[id]!.gesto).toBe(dosVueltas.includes(id) ? 2 : 1);
		}
	});

	it('al acomodarse los anteojos, una mano queda a la altura de la cabeza y cerca de ella', () => {
		const z = esqueleto(POSICIONES_KIN[idDeGesto('pie', 'anteojos')]!, 1);
		const manos = z.brazos.map((brazo) => brazo[2]!);
		expect(manos.some((mano) =>
			Math.abs(mano[1] - z.cabeza[1]) <= 5
			&& Math.hypot(mano[0] - z.cabeza[0], mano[1] - z.cabeza[1])
				<= ESTILO_PERSONAJE.radioCabeza)).toBe(true);
	});

	it('al mirar arriba, la cara mira arriba y el cuello se inclina hacia atrás', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'mirar')]!;
		expect(figura.cara).toBe('arriba');
		const espera = esqueleto(figura, 0);
		const gesto = esqueleto(figura, 1);
		expect(gesto.cabeza[0]).toBeLessThan(espera.cabeza[0]);
	});

	it('al estirarse, las dos manos quedan fuera de la cabeza y por encima del hombro', () => {
		const z = esqueleto(POSICIONES_KIN[idDeGesto('pie', 'estirar')]!, 1);
		for (const brazo of z.brazos) {
			const mano = brazo[2]!;
			expect(Math.hypot(
				mano[0] - z.cabeza[0], mano[1] - z.cabeza[1],
			)).toBeGreaterThan(ESTILO_PERSONAJE.radioCabeza);
			expect(mano[1]).toBeLessThan(z.hombro[1]);
		}
	});

	it('al respirar hondo, el tronco se endereza unos grados y las manos no se mueven', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'respirar')]!;
		expect(figura.llegada.tronco).toBeGreaterThan(figura.inicio.tronco);
		expect(figura.llegada.tronco - figura.inicio.tronco).toBeLessThanOrEqual(8);
		expect(figura.llegada.manos).toEqual(figura.inicio.manos);
	});

	it('al cambiar el peso de pierna, la cadera se corre hacia un pie', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'peso')]!;
		expect(figura.llegada.cadera[0]).toBeGreaterThan(figura.inicio.cadera[0] + 1);
		expect(figura.llegada.pies).toEqual(figura.inicio.pies);
	});

	it('al saludar, una mano sube por encima del hombro y lejos de la cabeza', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'saludar')]!;
		expect(figura.gesto).toBe(2);
		const z = esqueleto(figura, 1);
		const mano = z.brazos.map((brazo) => brazo[2]!).find((p) => p[1] < z.hombro[1]);
		expect(mano).toBeDefined();
		expect(Math.hypot(mano![0] - z.cabeza[0], mano![1] - z.cabeza[1]))
			.toBeGreaterThan(ESTILO_PERSONAJE.radioCabeza);
	});

	it('al mostrar los músculos, los dos codos quedan a la altura de los hombros y las manos por encima', () => {
		expect(GESTOS_PIE).toContain(idDeGesto('pie', 'musculos'));
		const figura = POSICIONES_KIN[idDeGesto('pie', 'musculos')]!;
		expect(figura.gesto).toBe(2);
		const z = esqueleto(figura, 1);
		for (const brazo of z.brazos) {
			expect(Math.abs(brazo[1]![1] - z.hombro[1])).toBeLessThanOrEqual(1);
			expect(brazo[2]![1]).toBeLessThan(brazo[1]![1]);
		}
	});

	it('en los gestos de un solo brazo, la mano quieta no sobresale del costado del cuerpo', () => {
		const ids = [
			idDeGesto('pie', 'anteojos'), idDeGesto('pie', 'saludar'),
			idDeGesto('pie', 'vincha'), idDeGesto('pie', 'oreja'),
		];
		for (const id of ids) {
			const mano = esqueleto(POSICIONES_KIN[id]!, 1).brazos[1]![2]!;
			expect(mano[0] + ESTILO_PERSONAJE.miembro.mano, id).toBeLessThanOrEqual(53.6);
		}
	});
});

describe('los gestos sentados de Kin', () => {
	it('solo tres vuelven dos veces', () => {
		const dosVueltas: string[] = [
			idDeGesto('sentado', 'ritmo'), idDeGesto('sentado', 'mover-pies'),
			idDeGesto('sentado', 'saludar'),
		];
		for (const id of GESTOS_SENTADO) {
			expect(POSICIONES_KIN[id]!.gesto).toBe(dosVueltas.includes(id) ? 2 : 1);
		}
	});

	it('al acomodarse los anteojos, una mano queda a la altura de la cabeza y cerca de ella', () => {
		const z = esqueleto(POSICIONES_KIN[idDeGesto('sentado', 'anteojos')]!, 1);
		const manos = z.brazos.map((brazo) => brazo[2]!);
		expect(manos.some((mano) =>
			Math.abs(mano[1] - z.cabeza[1]) <= 5
			&& Math.hypot(mano[0] - z.cabeza[0], mano[1] - z.cabeza[1])
				<= ESTILO_PERSONAJE.radioCabeza)).toBe(true);
	});

	it('al mirar arriba, la cara mira arriba y el cuello se inclina hacia atrás', () => {
		const figura = POSICIONES_KIN[idDeGesto('sentado', 'mirar')]!;
		expect(figura.cara).toBe('arriba');
		const espera = esqueleto(figura, 0);
		const gesto = esqueleto(figura, 1);
		expect(gesto.cabeza[0]).toBeLessThan(espera.cabeza[0]);
	});

	it('al estirarse, las dos manos quedan fuera de la cabeza y por encima del hombro', () => {
		const z = esqueleto(POSICIONES_KIN[idDeGesto('sentado', 'estirar')]!, 1);
		for (const brazo of z.brazos) {
			const mano = brazo[2]!;
			expect(Math.hypot(
				mano[0] - z.cabeza[0], mano[1] - z.cabeza[1],
			)).toBeGreaterThan(ESTILO_PERSONAJE.radioCabeza);
			expect(mano[1]).toBeLessThan(z.hombro[1]);
		}
	});

	it('al respirar hondo, el tronco se endereza unos grados y las manos no se mueven', () => {
		const figura = POSICIONES_KIN[idDeGesto('sentado', 'respirar')]!;
		expect(figura.inicio.tronco - figura.llegada.tronco).toBeGreaterThan(0);
		expect(figura.inicio.tronco - figura.llegada.tronco).toBeLessThanOrEqual(8);
		expect(figura.llegada.manos).toEqual(figura.inicio.manos);
	});
});

describe('todas las fichas de gestos de Kin', () => {
	it('cada lista mantiene su cantidad de gestos y el reposo de las nuevas posturas', () => {
		expect(GESTOS_PIE).toHaveLength(17);
		expect(GESTOS_SENTADO).toHaveLength(13);
		expect(GESTOS_LECTURA).toHaveLength(6);
		expect(GESTOS_BALDOSAS).toHaveLength(4);
		expect(GESTOS_PERDIDO).toHaveLength(7);
		expect(GESTOS_CUERDA).toHaveLength(4);
		expect(POSICIONES_KIN[KIN_LECTURA_ID]!.quieta).toBe(true);
		expect(POSICIONES_KIN[KIN_PERDIDO_ID]!.quieta).toBe(true);
		expect(POSICIONES_KIN[KIN_CUERDA_ID]!.frente).toBe(true);
		expect(POSICIONES_KIN[KIN_CUERDA_ID]!.afuera).toBe(true);
	});

	it('ninguna mano ni la cabeza se pasa de los bordes laterales', () => {
		const posturas: readonly PosturaKin[] = [
			'pie', 'sentado', 'lectura', 'baldosas', 'perdido', 'cuerda',
		];
		for (const postura of posturas) {
			for (const { id } of entradasDe(postura)) {
				const figura = POSICIONES_KIN[id]!;
				for (const paso of [0, 1]) {
					const actual = esqueleto(figura, paso);
					const cabeza = personaje(actual, figura).centro;
					const puntos = [
						...actual.brazos.map((brazo) => brazo[2]!),
						actual.cabeza,
						[cabeza[0] - ESTILO_PERSONAJE.radioCabeza, cabeza[1]] as Punto,
						[cabeza[0] + ESTILO_PERSONAJE.radioCabeza, cabeza[1]] as Punto,
					];
					for (const p of puntos) {
						expect(p[0], `${id} paso ${paso}`).toBeGreaterThanOrEqual(0);
						expect(p[0], `${id} paso ${paso}`).toBeLessThanOrEqual(100);
					}
				}
			}
		}
	});
});

describe('la postura de festejo de Kin', () => {
	it('es de frente, con los brazos arriba y contento, fuera de los gestos de espera', () => {
		const figura = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		expect(figura.frente).toBe(true);
		expect(figura.codos).toBe(-1);
		expect(figura.entorno).toEqual([]);
		expect(figura.animo).toBe('contento');
		expect(GESTOS_PIE).not.toContain(KIN_FESTEJO_ID);
		expect(GESTOS_SENTADO).not.toContain(KIN_FESTEJO_ID);
		expect(figura.inicio).toEqual({
			cadera: [50, 54], tronco: 90, manos: [[63, 55.4], [37, 55.4]], pies: [[55, 88], [45, 88]],
		});
		expect(figura.llegada).toEqual({
			cadera: [50, 54], tronco: 90, manos: [[70, 3.2], [30, 3.2]], pies: [[56.5, 88], [43.5, 88]],
		});
	});

	it('con los brazos abajo las manos quedan junto al cuerpo y arriba por encima de la cabeza', () => {
		const figura = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		const abajo = esqueleto(figura, 0);
		const arriba = esqueleto(figura, 1);
		for (const mano of abajo.brazos.map((brazo) => brazo[2]!)) {
			expect(mano[1]).toBeGreaterThan(abajo.hombro[1] + 10);
		}
		for (const mano of arriba.brazos.map((brazo) => brazo[2]!)) {
			expect(mano[1]).toBeLessThan(arriba.cabeza[1]);
		}
	});
});

describe('FiguraEjercicio dibuja la pose de reposo por su id', () => {
	it('dibuja la cabeza en la altura del esqueleto de reposo', () => {
		const instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: KIN_REPOSO_ID, panel: true, tamano: '10rem' },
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
