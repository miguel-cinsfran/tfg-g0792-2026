// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { readFileSync } from 'node:fs';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import type { SesionEnCurso } from '$lib/motor/schema';
import { marcarSerieCerrada, tomarSerieCerrada } from '$lib/sesion/serie-recien-cerrada';
import EstallidoSerie from './EstallidoSerie.svelte';
import DescansoSesion from './DescansoSesion.svelte';

const señales = vi.hoisted(() => ({
	sonar: vi.fn(),
	vibrar: vi.fn(),
	anunciar: vi.fn(),
	avisar: vi.fn(),
	cerrar: vi.fn(),
	preparar: vi.fn(),
	pausar: vi.fn(),
	reanudar: vi.fn(),
	sesion: null as SesionEnCurso | null,
}));

const reloj = vi.hoisted(() => ({
	ahora: 0,
	cola: [] as FrameRequestCallback[],
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: señales.sonar,
	precargar: vi.fn(),
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: señales.vibrar }));
vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: {
		cerrar: señales.cerrar,
		preparar: señales.preparar,
		pausar: señales.pausar,
		reanudar: señales.reanudar,
		anticipar: vi.fn(),
		compasVisible: () => null,
	},
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => señales.sesion,
	corregirUltimaSerie: vi.fn(),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: señales.anunciar,
	anunciarEnTurno: señales.anunciar,
}));
vi.mock('$lib/sesion/aviso-de-sesion', () => ({
	avisarSesion: señales.avisar,
	limpiarAvisoSesion: vi.fn(),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}

function medir(): void {
	Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
		const kin = this.classList?.contains('kin') ?? false;
		return {
			left: kin ? 100 : 0,
			top: kin ? 50 : 0,
			width: kin ? 80 : 400,
			height: kin ? 60 : 300,
			right: kin ? 180 : 400,
			bottom: kin ? 110 : 300,
			x: kin ? 100 : 0,
			y: kin ? 50 : 0,
			toJSON: () => ({}),
		} as DOMRect;
	};
}

function instalarReloj(): void {
	reloj.ahora = 0;
	reloj.cola = [];
	vi.spyOn(performance, 'now').mockImplementation(() => reloj.ahora);
	vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number => {
		reloj.cola.push(cb);
		return reloj.cola.length;
	});
	vi.stubGlobal('cancelAnimationFrame', () => {});
}

function avanzar(ms: number): void {
	reloj.ahora = ms;
	const cb = reloj.cola.shift();
	cb?.(ms);
	flushSync();
}

function contenedorConKin(): HTMLElement {
	const contenedor = document.createElement('div');
	contenedor.innerHTML = '<div class="kin"></div>';
	document.body.appendChild(contenedor);
	return contenedor;
}

function capa(): SVGSVGElement | null {
	return document.querySelector<SVGSVGElement>('[data-estallido="serie"]');
}

describe('el estallido al cerrar una serie', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		tomarSerieCerrada(performance.now());
		medir();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		localStorage.clear();
	});

	it('la señal se lee solo en el descanso, no en el dibujo', () => {
		const fuente = readFileSync('src/lib/components/EstallidoSerie.svelte', 'utf-8');
		expect(fuente).not.toContain('tomarSerieCerrada');
		expect(fuente).toContain('{ cerrada }: { cerrada: boolean } = $props()');
	});

	it('dibuja dos aros y dos coronas de doce chispas, cada una con su borde', () => {
		instalarReloj();
		marcarSerieCerrada(0);
		instancia = mount(EstallidoSerie, { target: contenedorConKin(), props: { cerrada: true } });
		flushSync();
		avanzar(200);

		const svg = capa();
		expect(svg).not.toBeNull();
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('style')).toContain('pointer-events: none');
		expect(svg?.querySelectorAll('circle.estallido-aro')).toHaveLength(4);
		expect(svg?.querySelectorAll('path.estallido-chispa')).toHaveLength(4);
		expect(svg?.querySelectorAll('[data-capa="borde"]')).toHaveLength(4);
		expect(svg?.querySelectorAll('[data-capa="relleno"]')).toHaveLength(4);
		for (const indice of ['1', '2']) {
			const coronas = svg?.querySelectorAll(`[data-corona="${indice}"]`) ?? [];
			expect(coronas).toHaveLength(2);
			for (const corona of coronas) {
				expect((corona.getAttribute('d') ?? '').split('M').length - 1).toBe(12);
			}
		}
		expect(svg?.querySelectorAll('[data-indice="1"]')).toHaveLength(2);
	});

	it('centra el dibujo en la caja de Kin, medida al montarse', () => {
		marcarSerieCerrada(performance.now());
		instancia = mount(EstallidoSerie, { target: contenedorConKin(), props: { cerrada: true } });
		flushSync();

		const aro = document.querySelector('circle.estallido-aro');
		expect(Number(aro?.getAttribute('cx'))).toBe(140);
		expect(Number(aro?.getAttribute('cy'))).toBe(80);
	});

	it('no dibuja nada si no se cerró una serie', () => {
		instancia = mount(EstallidoSerie, { target: contenedorConKin(), props: { cerrada: false } });
		flushSync();
		expect(capa()).toBeNull();
	});

	it('no dibuja nada sin movimiento', () => {
		localStorage.setItem('animaciones', 'desactivadas');
		marcarSerieCerrada(performance.now());
		instancia = mount(EstallidoSerie, { target: contenedorConKin(), props: { cerrada: true } });
		flushSync();
		expect(capa()).toBeNull();
	});

	it('se desmonta al terminar los 700 ms', () => {
		instalarReloj();
		marcarSerieCerrada(0);
		instancia = mount(EstallidoSerie, { target: contenedorConKin(), props: { cerrada: true } });
		flushSync();
		expect(capa()).not.toBeNull();

		avanzar(200);
		avanzar(450);
		avanzar(700);
		expect(capa()).toBeNull();
	});
});

describe('el estallido en el descanso de la sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		tomarSerieCerrada(performance.now());
		globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
		medir();
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		señales.sesion = {
			tipo: 'FULL_BODY',
			fecha_inicio: 0,
			plan: [{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
			indice_ejercicio: 0,
			indice_serie: 1,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		establecerCatalogo([]);
		señales.sesion = null;
		localStorage.clear();
	});

	function montarDescanso(): void {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: señales.sesion!,
				onFinDescanso: () => {},
				onAbrirReporteDolor: () => {},
				onTerminarSesion: () => {},
			},
		});
		flushSync();
	}

	it('aparece al cerrar una serie de verdad y no al volver del reporte de dolor', async () => {
		const { piloto } = await import('$lib/sesion/cableado-piloto.svelte');
		const { siguienteSubvista } = await import('$lib/sesion/fases');
		const evento = {
			tipo: 'cerrarSerie' as const,
			mostrarPreguntaEsfuerzo: false,
			esFinDeSesion: false,
			descanso: 'ninguno' as const,
		};
		const resultado = siguienteSubvista('EJERCICIO', evento);
		expect(resultado.tipo).toBe('ir-a');
		piloto.transicionar('EJERCICIO', evento, resultado, null, false);
		montarDescanso();
		expect(capa()).not.toBeNull();

		unmount(instancia!);
		instancia = undefined;
		montarDescanso();
		expect(capa()).toBeNull();

		unmount(instancia!);
		instancia = undefined;
		const dolor = { tipo: 'abrirDolor' as const, desde: 'DESCANSO' as const };
		piloto.transicionar('DESCANSO', dolor, siguienteSubvista('DESCANSO', dolor), null, false);
		montarDescanso();
		expect(capa()).toBeNull();
	});
});

