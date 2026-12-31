// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import {
	CLAVE_ANUNCIAR_GESTOS, ESPERA_ENTRE_ANUNCIOS_MS, anunciosDeGestosHabilitados,
	establecerAnunciosDeGestos, puedeAnunciarGesto, preferenciaAnunciosGestos, siguienteGesto,
} from './gestos';
import { establecerKinSeMuestra } from './presencia';
import {
	GESTOS_PIE, GESTOS_SENTADO, gestoDeId, idDeGesto,
} from '$lib/figuras/gestos-kin';
import { KIN_DE_PIE_ID } from '$lib/figuras/poses-kin';

beforeEach(() => {
	localStorage.clear();
});

describe('la preferencia de anunciar los gestos de Kin', () => {
	it('está en «algunos» de fábrica y guarda las tres opciones con la clave acordada', () => {
		expect(CLAVE_ANUNCIAR_GESTOS).toBe('kin-anunciar-gestos');
		expect(preferenciaAnunciosGestos()).toBe('algunos');

		establecerAnunciosDeGestos('todos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('todos');
		expect(preferenciaAnunciosGestos()).toBe('todos');

		establecerAnunciosDeGestos('ninguno');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('ninguno');
		expect(preferenciaAnunciosGestos()).toBe('ninguno');

		establecerAnunciosDeGestos('algunos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('algunos');
		expect(preferenciaAnunciosGestos()).toBe('algunos');
	});

	it('lee el ajuste anterior sin escribirlo: 1 vale «algunos» y 0 vale «ninguno»', () => {
		localStorage.setItem(CLAVE_ANUNCIAR_GESTOS, '1');
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('1');

		localStorage.setItem(CLAVE_ANUNCIAR_GESTOS, '0');
		expect(preferenciaAnunciosGestos()).toBe('ninguno');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('0');
	});

	it('cualquier otro valor o ninguno cae en «algunos» sin escribir', () => {
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBeNull();

		localStorage.setItem(CLAVE_ANUNCIAR_GESTOS, 'valor-ilegible');
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('valor-ilegible');
	});

	it('los anuncios de gestos exigen también que Kin se muestre, sin tocar la preferencia', () => {
		expect(anunciosDeGestosHabilitados()).toBe(true);
		establecerKinSeMuestra(false);
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBeNull();
		expect(anunciosDeGestosHabilitados()).toBe(false);

		establecerAnunciosDeGestos('todos');
		expect(anunciosDeGestosHabilitados()).toBe(false);
		establecerKinSeMuestra(true);
		expect(anunciosDeGestosHabilitados()).toBe(true);
		establecerAnunciosDeGestos('ninguno');
		expect(anunciosDeGestosHabilitados()).toBe(false);
	});
});

describe('el tiempo entre anuncios', () => {
	it('con «algunos» deja pasar treinta segundos entre un gesto y el siguiente', () => {
		expect(ESPERA_ENTRE_ANUNCIOS_MS).toBe(30_000);
		expect(puedeAnunciarGesto('algunos', 1_000, null)).toBe(true);
		expect(puedeAnunciarGesto('algunos', 30_999, 1_000)).toBe(false);
		expect(puedeAnunciarGesto('algunos', 31_000, 1_000)).toBe(true);
	});

	it('con «todos» anuncia cada movimiento y con «ninguno» nunca', () => {
		expect(puedeAnunciarGesto('todos', 1_000, null)).toBe(true);
		expect(puedeAnunciarGesto('todos', 1_001, 1_000)).toBe(true);
		expect(puedeAnunciarGesto('ninguno', 1_000, null)).toBe(false);
		expect(puedeAnunciarGesto('ninguno', 100_000, 1_000)).toBe(false);
	});
});

describe('cómo se reconoce cada gesto', () => {
	it('reconoce el gesto de cada pose, sentado inclusive, y no el reposo', () => {
		expect(gestoDeId(idDeGesto('pie', 'saludar'))).toBe('saludar');
		expect(gestoDeId(idDeGesto('sentado', 'estirar'))).toBe('estirar');
		expect(gestoDeId(KIN_DE_PIE_ID)).toBeNull();
	});

	it('reconoce los gestos nuevos de las dos posturas', () => {
		expect(gestoDeId(idDeGesto('pie', 'vincha'))).toBe('vincha');
		expect(gestoDeId('kin-pie-golpe')).toBe('golpe');
		expect(gestoDeId('kin-sentado-mover-pies')).toBe('mover-pies');
		expect(gestoDeId('kin-sentado-atras')).toBe('atras');
	});
});

describe('la elección de gestos sin repetir', () => {
	const TOTAL = 40;

	function secuencia(gestos: readonly string[], azar: () => number): string[] {
		let pendientes: string[] = [];
		let ultimo: string | null = null;
		const elegidos: string[] = [];
		for (let i = 0; i < TOTAL; i++) {
			const resultado = siguienteGesto(gestos, pendientes, ultimo, azar);
			elegidos.push(resultado.gesto);
			pendientes = resultado.pendientes;
			ultimo = resultado.gesto;
		}
		return elegidos;
	}

	function comprobar(gestos: readonly string[], azar: () => number): void {
		const elegidos = secuencia(gestos, azar);
		for (let inicio = 0; inicio + gestos.length <= elegidos.length; inicio += gestos.length) {
			const ciclo = elegidos.slice(inicio, inicio + gestos.length);
			expect(new Set(ciclo).size, `ciclo desde ${inicio}`).toBe(gestos.length);
			if (inicio > 0) expect(ciclo[0], `arranque desde ${inicio}`).not.toBe(elegidos[inicio - 1]);
		}
	}

	it('con azar fijo agota la postura antes de repetir y no abre con el último', () => {
		comprobar(GESTOS_PIE, () => 0);
		comprobar(GESTOS_SENTADO, () => 0);
	});

	it('con azar que recorre valores tampoco repite dentro de la ciclo', () => {
		let llamada = 0;
		const azar = () => (llamada++ % 11) / 11;
		comprobar(GESTOS_PIE, azar);
		llamada = 0;
		comprobar(GESTOS_SENTADO, azar);
	});

	it('un gesto inicial cuenta como hecho y no vuelve a salir en esa ciclo', () => {
		const vincha = idDeGesto('pie', 'vincha');
		let pendientes: string[] = GESTOS_PIE.filter((id) => id !== vincha);
		let ultimo: string | null = vincha;
		const elegidos: string[] = [];
		for (let i = 0; i < GESTOS_PIE.length - 1; i++) {
			const resultado = siguienteGesto(GESTOS_PIE, pendientes, ultimo, () => 0);
			elegidos.push(resultado.gesto);
			pendientes = resultado.pendientes;
			ultimo = resultado.gesto;
		}
		expect(elegidos).not.toContain(vincha);
		expect(new Set(elegidos).size).toBe(GESTOS_PIE.length - 1);
		expect(siguienteGesto(GESTOS_PIE, pendientes, ultimo, () => 0).gesto)
			.not.toBe(ultimo);
	});
});
