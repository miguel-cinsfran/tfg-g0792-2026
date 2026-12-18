// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
	aplicarMovimiento,
	guardarQuitarAnimaciones,
	hayMovimiento,
	iniciarEscuchaMovimiento,
	leerQuitarAnimaciones,
	resolverMovimiento,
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

	it('sin preferencia y con el sistema sin reducir hay movimiento', () => {
		expect(leerQuitarAnimaciones()).toBe(false);
		expect(resolverMovimiento(false, false)).toBe(true);
		expect(hayMovimiento()).toBe(true);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
	});

	it('con la preferencia guardada no hay movimiento', () => {
		guardarQuitarAnimaciones(true);
		expect(localStorage.getItem(CLAVE_QUITAR_ANIMACIONES)).toBe('1');
		expect(leerQuitarAnimaciones()).toBe(true);
		expect(resolverMovimiento(true, false)).toBe(false);
		expect(hayMovimiento()).toBe(false);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');
	});

	it('con el sistema reduciendo no hay movimiento aunque la preferencia este apagada', () => {
		sistemaReduce = true;
		instalarMatchMedia();
		expect(resolverMovimiento(false, true)).toBe(false);
		expect(hayMovimiento()).toBe(false);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');
	});

	it('un cambio del sistema se refleja sin recargar', () => {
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

	it('desactivar la preferencia devuelve el movimiento sin recargar', () => {
		guardarQuitarAnimaciones(true);
		aplicarMovimiento();
		expect(atributo()).toBe('quieto');

		guardarQuitarAnimaciones(false);
		aplicarMovimiento();
		expect(atributo()).toBe('activo');
		expect(hayMovimiento()).toBe(true);
	});
});
