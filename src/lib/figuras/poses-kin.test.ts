// Las comprobaciones geométricas del personaje aplicadas a la pose de
// reposo de Kin, más el dibujo de FiguraEjercicio a partir de su id.

// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { FIGURAS, dePie, type Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { personaje } from './personaje';
import { BASE_BASTON, BASE_LECTURA, type PosturaKin } from './bases-kin';
import {
	entradasDe, FICHAS, GESTOS_BALDOSAS, GESTOS_BASTON,
	GESTOS_CUERDA, GESTOS_LECTURA, GESTOS_PIE, GESTOS_PERDIDO, GESTOS_SEMANA, GESTOS_SENTADO,
	idDeGesto,
} from './gestos-kin';
import {
	KIN_BASTON_ID, KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_FESTEJO_ID, KIN_LECTURA_ID,
	KIN_PERDIDO_ID, KIN_REPOSO_ID, POSICIONES_KIN,
} from './poses-kin';
import { bastonDe, dedoEnHoja, LARGO_BASTON, manoEnHoja, MANO_HOJA, RADIO_PUNTA } from './objetos-kin';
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

describe('la postura de espera con bastón de Kin', () => {
	it('sostiene el bastón abierto en la mano lejana con el índice a lo largo', () => {
		const figura = POSICIONES_KIN[KIN_BASTON_ID]!;
		expect(figura).toBe(BASE_BASTON);
		expect(figura.inicio).toEqual({
			...dePie(50), manos: [[53, 55.2], [63, 42]], baston: 58.7,
		});
		expect(figura.llegada).toBe(figura.inicio);
		expect(figura.quieta).toBe(true);
		expect(figura.indice).toBe('agarra');
		expect(figura.entorno).toContainEqual({ tipo: 'baston' });
		const [a, b] = bastonDe(figura.inicio.manos[1]!, 58.7, 91);
		expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(LARGO_BASTON, 8);
		expect(b[1] + RADIO_PUNTA).toBeLessThanOrEqual(91);
	});
});

describe('los gestos con bastón de Kin', () => {
	it('van en el orden decidido y toques baja y sube la punta en una vuelta de 700 ms', () => {
		expect(GESTOS_BASTON).toEqual([
			'kin-baston-toques', 'kin-baston-explorar', 'kin-baston-paso',
			'kin-baston-apoyar', 'kin-baston-saludar', 'kin-baston-musculo',
			'kin-baston-anteojos', 'kin-baston-vincha', 'kin-baston-oreja',
			'kin-baston-respirar', 'kin-baston-cintura', 'kin-baston-saltitos',
		]);
		const toques = POSICIONES_KIN[idDeGesto('baston', 'toques')]!;
		expect(toques.gesto).toBe(1);
		expect(toques.msVuelta).toBe(700);
		expect(toques.medio?.baston).toBe(49);
		expect(toques.llegada.baston).toBe(58.7);
		expect(toques.llegada.cuello).toBe(84);
		const espera = bastonDe(BASE_BASTON.inicio.manos[1]!, 58.7, 91)[1];
		const subida = bastonDe([61, 41], 49, 91)[1];
		expect(subida[1]).toBeLessThan(espera[1] - 2);
	});

	it('en saltitos sube la mano lejana sin alternar y ningún gesto suelta el bastón', () => {
		const saltitos = POSICIONES_KIN[idDeGesto('baston', 'saltitos')]!;
		expect(saltitos.llegada.manos[1]).toEqual([63, 38]);
		expect(saltitos.alterna).toBeUndefined();
		for (const id of GESTOS_BASTON) {
			const figura = POSICIONES_KIN[id]!;
			expect(figura.indice, id).toBe('agarra');
			expect(figura.entorno, id).toContainEqual({ tipo: 'baston' });
			for (const k of [0, 0.25, 0.5, 0.75, 1]) {
				const z = esqueleto(figura, k);
				const mano = z.brazos[1]![2]!;
				const [a, b] = bastonDe(mano, z.baston, 91);
				expect(Math.hypot(b[0] - a[0], b[1] - a[1]), `${id} k=${k}`).toBeCloseTo(LARGO_BASTON, 6);
				const dx = b[0] - a[0], dy = b[1] - a[1];
				const cruz = (mano[0] - a[0]) * dy - (mano[1] - a[1]) * dx;
				expect(Math.abs(cruz), `${id} k=${k} mano sobre el bastón`).toBeLessThanOrEqual(0.01);
				expect(b[0], `${id} k=${k} x`).toBeGreaterThan(0);
				expect(b[0], `${id} k=${k} x`).toBeLessThan(100);
				expect(b[1] + RADIO_PUNTA, `${id} k=${k} y`).toBeLessThanOrEqual(94);
			}
		}
	});
});

describe('la postura y los gestos de lectura de Kin', () => {
	it('tiene la cabeza levantada y el índice sobre la hoja en la espera', () => {
		expect(BASE_LECTURA.inicio).toEqual({
			...dePie(50), cuello: 98, manos: [[61.67, 41.06], [61.83, 52.78]],
		});
		expect(BASE_LECTURA.quieta).toBe(true);
		expect(BASE_LECTURA.indice).toBe('lee');
		expect(BASE_LECTURA.entorno).toContainEqual({ tipo: 'hoja' });
		const z = esqueleto(BASE_LECTURA, 1);
		const dedo = [z.brazos[0]![2]![0] + 5.283, z.brazos[0]![2]![1] - 1.849];
		const esperado = dedoEnHoja(MANO_HOJA, 0, 0);
		expect(dedo[0]).toBeCloseTo(esperado[0], 1);
		expect(dedo[1]).toBeCloseTo(esperado[1], 1);
	});

	it('recorre el primer renglón y baja al segundo en línea recta', () => {
		const recorrer = FICHAS.lectura.recorrer;
		expect(recorrer.arco).toBeUndefined();
		expect(recorrer.medio?.manos[0]).toEqual(manoEnHoja(MANO_HOJA, 0, 2).map((v) => +v.toFixed(2)));
		expect(recorrer.llegada.manos[0]).toEqual(manoEnHoja(MANO_HOJA, 1, 1).map((v) => +v.toFixed(2)));
		expect(recorrer.medio?.cuello).toBe(98);
		expect(recorrer.llegada.cuello).toBe(98);
		expect(recorrer.medio?.manos[1]).toEqual(BASE_LECTURA.inicio.manos[1]);
		const medio = esqueleto(recorrer, 0.25).brazos[0]![2]!;
		const a = BASE_LECTURA.inicio.manos[0], b = recorrer.medio!.manos[0];
		const cruz = (medio[0] - a[0]) * (b[1] - a[1]) - (medio[1] - a[1]) * (b[0] - a[0]);
		expect(Math.abs(cruz)).toBeLessThanOrEqual(0.01);
	});

	it('muestra la ficha, recoge el índice al pensar y rascar y asiente con el cuello erguido', () => {
		expect('acercar' in FICHAS.lectura).toBe(false);
		expect(FICHAS.lectura.mostrar.llegada.manos).toEqual([[69.84, 34.28], [70, 46]]);
		expect(FICHAS.lectura.mostrar.llegada.cuello).toBe(98);
		expect(FICHAS.lectura.pensar.indice).toBe('recoge');
		expect(FICHAS.lectura.pensar.llegada.cuello).toBe(100);
		expect(FICHAS.lectura.rascar.indice).toBe('recoge');
		expect(FICHAS.lectura.rascar.llegada.cuello).toBe(94);
		expect(FICHAS.lectura.asentir.llegada.cuello).toBe(74);
		for (const { id, figura } of entradasDe('lectura')) {
			expect(figura.entorno, id).toContainEqual({ tipo: 'hoja' });
			const reposoMano = esqueleto(BASE_LECTURA, 0).brazos[1]![2]!;
			const quieta = (mano: Punto, cuando: string): void => {
				expect(mano[0], `${id} ${cuando} x`).toBeCloseTo(reposoMano[0], 1);
				expect(mano[1], `${id} ${cuando} y`).toBeCloseTo(reposoMano[1], 1);
			};
			quieta(esqueleto(figura, 0).brazos[1]![2]!, 'inicio mano lejana');
			if (id !== idDeGesto('lectura', 'mostrar')) {
				quieta(esqueleto(figura, 1).brazos[1]![2]!, 'llegada mano lejana');
			}
		}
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

	it('al tocarse la vincha, el codo va hacia atrás sin dejar la cara tapada', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'vincha')]!;
		expect(figura.llegada.codo).toEqual([-1, 1]);
		const espera = esqueleto(figura, 0);
		const gesto = esqueleto(figura, 1);
		expect(gesto.brazos[0]![1]![0]).toBeLessThan(espera.brazos[0]![1]![0]);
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

	it('al respirar hondo, el tronco se endereza unos grados y una mano sube al pecho', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'respirar')]!;
		expect(figura.llegada.tronco).toBeGreaterThan(figura.inicio.tronco);
		expect(figura.llegada.tronco - figura.inicio.tronco).toBeLessThanOrEqual(8);
		expect(figura.llegada.manos).toEqual([[52.5, 35], [51, 55.2]]);
	});

	it('al llevar el ritmo, la cadera baja y el cuello se inclina con las manos a la vista', () => {
		const figura = POSICIONES_KIN[idDeGesto('pie', 'ritmo')]!;
		expect(figura.llegada.cadera[1]).toBeGreaterThan(figura.inicio.cadera[1] + 1);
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
			expect(mano[0] + ESTILO_PERSONAJE.miembro.mano, id).toBeLessThanOrEqual(57.3);
		}
	});
});

describe('los gestos sentados de Kin', () => {
	it('solo tres vuelven dos veces', () => {
		const dosVueltas: string[] = [
			idDeGesto('sentado', 'ritmo'), idDeGesto('sentado', 'mover-pies'),
			idDeGesto('sentado', 'saludar'), idDeGesto('sentado', 'musculo'),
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

	it('al mostrar el músculo, dobla un brazo y sonríe en dos vueltas', () => {
		const figura = POSICIONES_KIN[idDeGesto('sentado', 'musculo')]!;
		expect(figura.gesto).toBe(2);
		expect(figura.animo).toBe('contento');
		expect(figura.llegada.manos[0]).toEqual([57, 47.2]);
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

	it('al respirar hondo, el tronco se abre unos grados y una mano se apoya en el piso', () => {
		const figura = POSICIONES_KIN[idDeGesto('sentado', 'respirar')]!;
		expect(figura.llegada.tronco - figura.inicio.tronco).toBeGreaterThan(0);
		expect(figura.llegada.tronco - figura.inicio.tronco).toBeLessThanOrEqual(8);
		expect(figura.llegada.manos).toEqual([[50, 69], [35.5, 87.4]]);
	});
});

describe('todas las fichas de gestos de Kin', () => {
	it('cada lista mantiene su cantidad de gestos y el reposo de las nuevas posturas', () => {
		expect(GESTOS_PIE).toHaveLength(15);
		expect(GESTOS_BASTON).toHaveLength(12);
		expect(GESTOS_SENTADO).toHaveLength(13);
		expect(GESTOS_LECTURA).toHaveLength(6);
		expect([GESTOS_BALDOSAS.length, GESTOS_SEMANA.length]).toEqual([4, 1]);
		expect(GESTOS_PERDIDO).toHaveLength(7);
		expect(GESTOS_CUERDA).toHaveLength(4);
		expect(POSICIONES_KIN[KIN_BASTON_ID]!.quieta).toBe(true);
		expect(POSICIONES_KIN[KIN_LECTURA_ID]!.quieta).toBe(true);
		expect(POSICIONES_KIN[KIN_PERDIDO_ID]!.quieta).toBe(true);
		expect(POSICIONES_KIN[KIN_CUERDA_ID]!.frente).toBe(true);
		expect(POSICIONES_KIN[KIN_CUERDA_ID]!.afuera).toBe(true);
	});

	it('ninguna mano ni la cabeza se pasa de los bordes laterales', () => {
		const posturas: readonly PosturaKin[] = [
			'pie', 'baston', 'sentado', 'lectura', 'baldosas', 'semana', 'perdido', 'cuerda',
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
