// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
	aplicarMovimiento,
	guardarAnimaciones,
	hayMovimiento,
	iniciarEscuchaMovimiento,
	leerAnimaciones,
	resolverMovimiento,
	CLAVE_ANIMACIONES,
	CLAVE_QUITAR_ANIMACIONES
} from './movimiento';

type Oyente = (evento: { matches: boolean }) => void;

const matchMediaOriginal = window.matchMedia;
let sistemaReduce = false;
let oyentes: Oyente[] = [];

function instalarMatchMedia(): void {
	oyentes = [];
	window.matchMedia = ((consulta: string) =>
		({
			matches: consulta.includes('prefers-reduced-motion') ? sistemaReduce : false,
			media: consulta,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
			addEventListener: (_tipo: string, fn: Oyente) => {
				oyentes.push(fn);
			},
			removeEventListener: (_tipo: string, fn: Oyente) => {
				oyentes = oyentes.filter((o) => o !== fn);
			},
			dispatchEvent: () => false
		})) as unknown as typeof window.matchMedia;
}

function cambiarSistema(nuevo: boolean): void {
	sistemaReduce = nuevo;
	for (const oyente of [...oyentes]) oyente({ matches: nuevo });
}

function atributo(): string | null {
	return document.documentElement.getAttribute('data-movimiento');
}

describe('movimiento', () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.removeAttribute('data-movimiento');
		sistemaReduce = false;
		instalarMatchMedia();
	});

	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('sin preferencia, el valor de fábrica es activadas y hay movimiento', () => {
		expect(leerAnimaciones()).toBe('activadas');
		expect(resolverMovimiento('activadas', false)).toBe(true);
		expect(hayMovimiento()).toBe(true);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
	});

	it('sin preferencia y con el teléfono reduciendo hay movimiento', () => {
		sistemaReduce = true;
		instalarMatchMedia();
		expect(leerAnimaciones()).toBe('activadas');
		expect(resolverMovimiento('activadas', true)).toBe(true);
		expect(hayMovimiento()).toBe(true);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
	});

	it('con "desactivadas" no hay movimiento aunque el sistema no reduzca', () => {
		guardarAnimaciones('desactivadas');
		expect(localStorage.getItem(CLAVE_ANIMACIONES)).toBe('desactivadas');
		expect(resolverMovimiento('desactivadas', false)).toBe(false);
		expect(hayMovimiento()).toBe(false);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');
	});

	it('con el teléfono reduciendo y activadas, hay movimiento', () => {
		sistemaReduce = true;
		instalarMatchMedia();
		guardarAnimaciones('activadas');
		expect(resolverMovimiento('activadas', true)).toBe(true);
		expect(hayMovimiento()).toBe(true);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
	});

	it('con "sistema" y el teléfono reduciendo no hay movimiento', () => {
		sistemaReduce = true;
		instalarMatchMedia();
		guardarAnimaciones('sistema');
		expect(resolverMovimiento('sistema', true)).toBe(false);
		expect(hayMovimiento()).toBe(false);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');
	});

	it('la clave vieja "quitar-animaciones" en 1 se lee como "desactivadas"', () => {
		localStorage.setItem(CLAVE_QUITAR_ANIMACIONES, '1');
		expect(leerAnimaciones()).toBe('desactivadas');
		expect(hayMovimiento()).toBe(false);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');
	});

	it('con quitar-animaciones en 1 y después sistema elegido, sin reducción del teléfono, hay movimiento', () => {
		localStorage.setItem(CLAVE_QUITAR_ANIMACIONES, '1');
		guardarAnimaciones('sistema');
		expect(leerAnimaciones()).toBe('sistema');
		expect(hayMovimiento()).toBe(true);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
	});

	it('un cambio del sistema se refleja sin recargar mientras la opción es "sistema"', () => {
		guardarAnimaciones('sistema');
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
		const detener = iniciarEscuchaMovimiento();

		cambiarSistema(true);
		expect(atributo()).toBe('quieto');
		cambiarSistema(false);
		expect(atributo()).toBe('activo');

		detener();
		cambiarSistema(true);
		expect(atributo()).toBe('activo');
	});

	it('un cambio del sistema no quita el movimiento con "activadas"', () => {
		guardarAnimaciones('activadas');
		aplicarMovimiento();
		const detener = iniciarEscuchaMovimiento();

		cambiarSistema(true);
		expect(atributo()).toBe('activo');
		detener();
	});

	it('elegir "sistema" devuelve el movimiento sin recargar', () => {
		guardarAnimaciones('desactivadas');
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');

		guardarAnimaciones('sistema');
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
		expect(hayMovimiento()).toBe(true);
	});
});
