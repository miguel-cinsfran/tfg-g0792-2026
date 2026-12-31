// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import EjercicioSesion from './EjercicioSesion.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { FIGURAS, type Punto } from '$lib/figuras/figuras';
import type { EstadoPiloto } from '$lib/sesion/conducir-piloto';
import type { SesionEnCurso } from '$lib/motor/schema';
import { partituraDeRitmo, type Golpe } from '$lib/sonido/partitura';

const estadoPiloto = vi.hoisted(() => ({
	leer: () => null as unknown,
	escribir: (_estado: unknown) => {},
}));

const compas = vi.hoisted(() => ({
	visible: null as { ceroMs: number; golpes: readonly Golpe[] } | null,
}));

const estadosDelPiloto = new SvelteMap<string, unknown>();
estadosDelPiloto.set('actual', null);
estadoPiloto.leer = () => estadosDelPiloto.get('actual');
estadoPiloto.escribir = (valor) => estadosDelPiloto.set('actual', valor);

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: {
		compasVisible: () => compas.visible,
	},
}));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		obtenerEstado: () => estadoPiloto.leer(),
		registrarDestino: () => {},
		entrarSiCorresponde: () => {},
		vigilarSegundoPlano: () => () => {},
		modo: () => 'automatico',
		enPausa: () => false,
	},
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const PRIMERO: EstadoPiloto = {
	accion: 'sostener', restantes: 10, duracion: 30, enPausa: false, ciclo: 1, lado: 'primero',
};
const CAMBIO: EstadoPiloto = {
	accion: 'cambio', restantes: 5, duracion: 5, enPausa: false, ciclo: 1,
};
const SEGUNDO: EstadoPiloto = {
	accion: 'sostener', restantes: 10, duracion: 30, enPausa: false, ciclo: 1, lado: 'segundo',
};
const CAMBIO_EN_PAUSA: EstadoPiloto = {
	accion: 'cambio', restantes: 3, duracion: 5, enPausa: true, ciclo: 1,
};
const SEGUNDO_EN_PAUSA: EstadoPiloto = {
	accion: 'sostener', restantes: 10, duracion: 30, enPausa: true, ciclo: 1, lado: 'segundo',
};

function sesionDe(id: string): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: [{ ejercicio_id: id, series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function puntosDeTrazo(d: string): Punto[] {
	const fichas = d.match(/[MLHVQACZ]|-?\d+(?:\.\d+)?/g) ?? [];
	const puntos: Punto[] = [];
	let actual: Punto = [0, 0];
	let i = 0;
	while (i < fichas.length) {
		const orden = fichas[i++]!;
		const numero = () => Number(fichas[i++]);
		if (orden === 'M' || orden === 'L') {
			actual = [numero(), numero()];
			puntos.push(actual);
		} else if (orden === 'H') {
			actual = [numero(), actual[1]!];
			puntos.push(actual);
		} else if (orden === 'V') {
			actual = [actual[0]!, numero()];
			puntos.push(actual);
		} else if (orden === 'Q') {
			puntos.push([numero(), numero()]);
			actual = [numero(), numero()];
			puntos.push(actual);
		} else if (orden === 'A') {
			numero(); numero(); numero(); numero(); numero();
			actual = [numero(), numero()];
			puntos.push(actual);
		}
	}
	return puntos;
}

type Dibujo = {
	vx: number;
	vy: number;
	ancho: number;
	alto: number;
	transform: string;
	puntos: Punto[];
	cabeza: Punto;
	cuerpo: string;
	lentes: number;
};

function dibujoDe(svg: SVGElement): Dibujo {
	const [vx, vy, ancho, alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
	const grupo = svg.querySelector(':scope > g');
	const transform = grupo?.getAttribute('transform') ?? '';
	const espejo = transform.match(/^translate\((-?[\d.]+) 0\) scale\(-1 1\)$/);
	const centro = espejo === null ? null : Number(espejo[1]) / 2;
	const orientar = (p: Punto): Punto => centro === null ? p : [2 * centro - p[0]!, p[1]!];
	const puntos: Punto[] = [];
	const piezas = grupo
		? [...grupo.querySelectorAll('path, circle, rect, polygon')]
			.filter((pieza) => {
				const anidado = pieza.closest('g[transform]');
				return anidado === null || anidado === grupo;
			})
		: [];
	for (const pieza of piezas) {
		if (pieza.tagName === 'path') {
			puntos.push(...puntosDeTrazo(pieza.getAttribute('d') ?? '').map(orientar));
		} else if (pieza.tagName === 'circle') {
			puntos.push(orientar([Number(pieza.getAttribute('cx')), Number(pieza.getAttribute('cy'))]));
		} else if (pieza.tagName === 'rect') {
			const x = Number(pieza.getAttribute('x'));
			const y = Number(pieza.getAttribute('y'));
			puntos.push(orientar([x, y]), orientar([
				x + Number(pieza.getAttribute('width')),
				y + Number(pieza.getAttribute('height')),
			]));
		} else if (pieza.tagName === 'polygon') {
			for (const par of (pieza.getAttribute('points') ?? '').trim().split(/\s+/)) {
				const [x, y] = par.split(',').map(Number);
				puntos.push(orientar([x!, y!]));
			}
		}
	}
	const cabeza = svg.querySelector('circle.cab') as SVGCircleElement;
	return {
		vx: vx!, vy: vy!, ancho: ancho!, alto: alto!, transform,
		puntos,
		cabeza: orientar([Number(cabeza.getAttribute('cx')), Number(cabeza.getAttribute('cy'))]),
		cuerpo: piezas.map((p) => p.getAttribute('d') ?? p.getAttribute('points') ?? '').join('|'),
		lentes: svg.querySelectorAll('.lente').length,
	};
}

function esperarDentroDelCuadro(dibujo: Dibujo, id: string): void {
	for (const [x, y] of dibujo.puntos) {
		expect(x, `${id} x fuera del cuadro`).toBeGreaterThanOrEqual(dibujo.vx - 0.2);
		expect(x, `${id} x fuera del cuadro`).toBeLessThanOrEqual(dibujo.vx + dibujo.ancho + 0.2);
		expect(y, `${id} y fuera del cuadro`).toBeGreaterThanOrEqual(dibujo.vy - 0.2);
		expect(y, `${id} y fuera del cuadro`).toBeLessThanOrEqual(dibujo.vy + dibujo.alto + 0.2);
	}
}

describe('el dibujo del segundo lado en la sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		localStorage.setItem('animaciones', 'desactivadas');
		compas.visible = null;
		popularCatalogo(catalogoRaw);
		estadoPiloto.escribir(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		localStorage.clear();
	});

	function dibujarEnSesion(id: string, estado: EstadoPiloto | null): Dibujo {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		estadoPiloto.escribir(estado);
		instancia = mount(EjercicioSesion, {
			target: document.body,
			props: {
				sesion: sesionDe(id),
				onAbrirCambio: () => {},
				onReportarDolor: () => {},
				onTerminarSesion: () => {},
				onSerieTerminada: () => {},
				onCronometroParado: () => {},
			},
		});
		flushSync();
		const svg = document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement;
		expect(svg.getAttribute('aria-hidden')).toBe('true');
		return dibujoDe(svg);
	}

	it('en una estocada muestra el otro lado desde el cambio, también en pausa, y vuelve al primero en la serie siguiente', () => {
		const id = 'ej-060-uni-zancada-estatica';
		const primero = dibujarEnSesion(id, PRIMERO);
		const cambio = dibujarEnSesion(id, CAMBIO);
		const segundo = dibujarEnSesion(id, SEGUNDO);
		const pausaCambio = dibujarEnSesion(id, CAMBIO_EN_PAUSA);
		const pausaSegundo = dibujarEnSesion(id, SEGUNDO_EN_PAUSA);
		const siguiente = dibujarEnSesion(id, null);

		expect(siguiente.cuerpo, 'serie siguiente').toBe(primero.cuerpo);
		for (const [nombre, otro] of [
			['cambio', cambio], ['segundo', segundo],
			['pausa en el cambio', pausaCambio], ['pausa en el segundo', pausaSegundo],
		] as const) {
			expect(otro.cuerpo, nombre).not.toBe(primero.cuerpo);
			expect(otro.cuerpo, nombre).toBe(segundo.cuerpo);
			expect(otro.transform, nombre).toBe('');
		}
		expect(primero.cabeza).toEqual(segundo.cabeza);
	});

	it('en una estocada intercambia la pierna cercana con la lejana', () => {
		const id = 'ej-060-uni-zancada-estatica';
		dibujarEnSesion(id, PRIMERO);
		const svgPrimero = document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement;
		const piernaCercana = [...svgPrimero.querySelectorAll('path.piel')]
			.map((p) => p.getAttribute('d'));
		const segundo = dibujarEnSesion(id, SEGUNDO);
		expect(segundo.transform).toBe('');
		expect(piernaCercana).toContain(
			(document.querySelector('path.pierna-lejos') as SVGPathElement).getAttribute('d'),
		);
	});

	it('en la plancha lateral ve el cuerpo entero en espejo, con la cabeza del otro lado y la cara a la vista', () => {
		const id = 'ej-075-core-plancha-lateral';
		const primero = dibujarEnSesion(id, PRIMERO);
		const cambio = dibujarEnSesion(id, CAMBIO);
		const segundo = dibujarEnSesion(id, SEGUNDO);
		const pausaCambio = dibujarEnSesion(id, CAMBIO_EN_PAUSA);
		const pausaSegundo = dibujarEnSesion(id, SEGUNDO_EN_PAUSA);
		const siguiente = dibujarEnSesion(id, null);

		const centro = primero.vx + primero.ancho / 2;
		const esperado = `translate(${2 * centro} 0) scale(-1 1)`;
		for (const [nombre, otro] of [
			['cambio', cambio], ['segundo', segundo],
			['pausa en el cambio', pausaCambio], ['pausa en el segundo', pausaSegundo],
		] as const) {
			expect(otro.transform, nombre).toBe(esperado);
			expect(otro.cuerpo, nombre).toBe(primero.cuerpo);
			expect(otro.cabeza[0], nombre).toBeCloseTo(2 * centro - primero.cabeza[0]!, 1);
			expect(otro.cabeza[1], nombre).toBeCloseTo(primero.cabeza[1]!, 1);
			expect(otro.lentes, nombre).toBeGreaterThan(0);
			esperarDentroDelCuadro(otro, `${id} ${nombre}`);
		}
		expect(siguiente.cuerpo).toBe(primero.cuerpo);
		expect(siguiente.transform).toBe('');
	});

	it('en los ocho ejercicios por serie del catálogo el segundo lado cambia y nada sale del cuadro', () => {
		const porSerie = obtenerCatalogo().filter((e) => e.lados === 'por-serie');
		expect(porSerie).toHaveLength(8);
		for (const ejercicio of porSerie) {
			const primero = dibujarEnSesion(ejercicio.id, PRIMERO);
			const segundo = dibujarEnSesion(ejercicio.id, SEGUNDO);
			const marca = (d: Dibujo) => `${d.transform}|${d.cuerpo}`;
			expect(marca(segundo), ejercicio.id).not.toBe(marca(primero));
			esperarDentroDelCuadro(segundo, ejercicio.id);
		}
	});

	it('en los otros veintidós ejercicios del catálogo el dibujo no cambia con el segundo lado', () => {
		const otros = obtenerCatalogo().filter((e) => e.lados !== 'por-serie');
		expect(otros).toHaveLength(22);
		for (const ejercicio of otros) {
			const primero = dibujarEnSesion(ejercicio.id, PRIMERO);
			const segundo = dibujarEnSesion(ejercicio.id, SEGUNDO);
			expect(`${segundo.transform}|${segundo.cuerpo}`, ejercicio.id)
				.toBe(`${primero.transform}|${primero.cuerpo}`);
		}
	});
});

describe('la prop segundoLado de FiguraEjercicio', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		localStorage.setItem('animaciones', 'desactivadas');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		localStorage.clear();
	});

	function dibujar(id: string, segundoLado?: boolean): { svg: SVGElement; dibujo: Dibujo } {
		document.body.innerHTML = '';
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: segundoLado === undefined ? { id, panel: true } : { id, panel: true, segundoLado },
		});
		flushSync();
		const svg = document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement;
		return { svg, dibujo: dibujoDe(svg) };
	}

	it('por defecto y con falso el dibujo es el mismo en todas las figuras', () => {
		for (const id of Object.keys(FIGURAS)) {
			const sinProp = dibujar(id).svg.innerHTML;
			const conFalso = dibujar(id, false).svg.innerHTML;
			expect(conFalso, id).toBe(sinProp);
		}
	});

	it('en la extensión cruzada, que ya alterna sola, no hace nada', () => {
		const id = 'ej-073-core-extension-cruzada';
		expect(dibujar(id, true).svg.innerHTML).toBe(dibujar(id, false).svg.innerHTML);
	});

	it('en las dos planchas laterales espeja sin intercambiar miembros', () => {
		for (const id of ['ej-074-core-plancha-lateral-rodillas', 'ej-075-core-plancha-lateral']) {
			const { dibujo: primero } = dibujar(id, false);
			const { dibujo: segundo } = dibujar(id, true);
			const centro = primero.vx + primero.ancho / 2;
			expect(segundo.transform, id).toBe(`translate(${2 * centro} 0) scale(-1 1)`);
			expect(segundo.cuerpo, id).toBe(primero.cuerpo);
			expect(segundo.cabeza[0], id).toBeCloseTo(2 * centro - primero.cabeza[0]!, 1);
			expect(segundo.lentes, id).toBeGreaterThan(0);
			esperarDentroDelCuadro(segundo, id);
		}
	});

	it('en las otras seis figuras por serie intercambia miembros sin espejar', () => {
		for (const id of [
			'ej-050-hinge-puente-una-pierna', 'ej-052-hinge-peso-muerto-una-pierna',
			'ej-061-uni-subida-escalon', 'ej-060-uni-zancada-estatica',
			'ej-062-uni-zancada-inversa', 'ej-063-uni-sentadilla-bulgara',
		]) {
			const { dibujo: primero } = dibujar(id, false);
			const { dibujo: segundo } = dibujar(id, true);
			expect(segundo.transform, id).toBe('');
			expect(segundo.cuerpo, id).not.toBe(primero.cuerpo);
			expect(segundo.cabeza, id).toEqual(primero.cabeza);
			esperarDentroDelCuadro(segundo, id);
		}
	});
});

describe('el segundo lado con las animaciones encendidas', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		localStorage.setItem('animaciones', 'activadas');
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(4, 2) };
		popularCatalogo(catalogoRaw);
		vi.useFakeTimers();
		estadoPiloto.escribir(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montarSesion(id: string, estado: EstadoPiloto | null): Promise<Dibujo> {
		estadoPiloto.escribir(estado);
		instancia = mount(EjercicioSesion, {
			target: document.body,
			props: {
				sesion: sesionDe(id),
				onAbrirCambio: () => {},
				onReportarDolor: () => {},
				onTerminarSesion: () => {},
				onSerieTerminada: () => {},
				onCronometroParado: () => {},
			},
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(32);
		compas.visible = null;
		await vi.advanceTimersByTimeAsync(32);
		flushSync();
		return dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);
	}

	it('en una estocada intercambia miembros con ritmo en marcha, en el cambio, en el segundo lado y en pausa', async () => {
		const ritmoPrimero: EstadoPiloto = {
			accion: 'ritmo', repeticion: 1, total: 4, enPausa: false, ciclo: 1, lado: 'primero',
		};
		const ritmoSegundo: EstadoPiloto = { ...ritmoPrimero, lado: 'segundo' };
		const pausaSegundo: EstadoPiloto = { ...ritmoSegundo, enPausa: true };

		const primero = await montarSesion('ej-060-uni-zancada-estatica', ritmoPrimero);

		estadoPiloto.escribir(CAMBIO);
		flushSync();
		const cambio = dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);

		estadoPiloto.escribir(ritmoSegundo);
		flushSync();
		const segundo = dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);

		estadoPiloto.escribir(pausaSegundo);
		flushSync();
		const pausa = dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);

		estadoPiloto.escribir(null);
		flushSync();
		const siguiente = dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);

		expect(siguiente.cuerpo).toBe(primero.cuerpo);
		for (const [nombre, otro] of [
			['cambio', cambio], ['segundo', segundo], ['pausa en el segundo', pausa],
		] as const) {
			expect(otro.cuerpo, nombre).not.toBe(primero.cuerpo);
			expect(otro.cuerpo, nombre).toBe(segundo.cuerpo);
			expect(otro.transform, nombre).toBe('');
		}
	});

	it('en la plancha lateral con sostener en el segundo lado el espejo sigue puesto', async () => {
		const primero = await montarSesion('ej-075-core-plancha-lateral', PRIMERO);
		estadoPiloto.escribir(SEGUNDO);
		flushSync();
		const segundo = dibujoDe(document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement);
		const centro = primero.vx + primero.ancho / 2;
		expect(segundo.transform).toBe(`translate(${2 * centro} 0) scale(-1 1)`);
		expect(segundo.cuerpo).toBe(primero.cuerpo);
		expect(segundo.cabeza[0]).toBeCloseTo(2 * centro - primero.cabeza[0]!, 1);
		expect(segundo.lentes).toBeGreaterThan(0);
	});

	it('en la plancha lateral, en el segundo lado y en el golpe del ritmo el espejo se mantiene', async () => {
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(4, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: {
				id: 'ej-075-core-plancha-lateral',
				panel: true,
				segundoLado: true,
				ritmo: 'ritmo',
			},
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		const svg = document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement;
		expect(svg.querySelector('.ritmo-onda')).not.toBeNull();
		const [vx, , ancho] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
		const espejo = `translate(${2 * vx! + ancho!} 0) scale(-1 1)`;
		const transform = svg.querySelector(':scope > g')?.getAttribute('transform') ?? '';
		expect(transform.startsWith(espejo)).toBe(true);
		expect(transform.slice(espejo.length)).toMatch(/scale\(1\.0400 0\.9600\)/);
	});
});
