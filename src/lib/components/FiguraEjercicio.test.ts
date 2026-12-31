// @vitest-environment jsdom

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import EjercicioSesion from './EjercicioSesion.svelte';
import { FIGURAS } from '$lib/figuras/figuras';
import { idDeGesto } from '$lib/figuras/gestos-kin';
import { POSICIONES_KIN } from '$lib/figuras/poses-kin';
import type { Punto } from '$lib/figuras/figuras';
import { esqueleto } from '$lib/figuras/esqueleto';
import { personaje } from '$lib/figuras/personaje';
import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
import { partituraDeRitmo, type Golpe } from '$lib/sonido/partitura';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import type { SesionEnCurso } from '$lib/motor/schema';

const ID = 'ej-001-push-h-flexion-pared';

const compas = vi.hoisted(() => ({
	visible: null as { ceroMs: number; golpes: readonly Golpe[] } | null,
	consultas: 0,
}));

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: {
		compasVisible: () => {
			compas.consultas += 1;
			return compas.visible;
		},
	},
}));

const estadoPiloto = vi.hoisted(() => ({ actual: null as unknown }));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		obtenerEstado: () => estadoPiloto.actual,
		registrarDestino: () => {},
		entrarSiCorresponde: () => {},
		vigilarSegundoPlano: () => () => {},
		modo: () => 'automatico',
		enPausa: () => false,
	},
}));

const medicion = vi.hoisted(() => ({
	ancho: null as number | null,
	notificar: null as (() => void) | null,
}));

class ResizeObserverStub {
	constructor(callback: ResizeObserverCallback) {
		medicion.notificar = () => {
			if (medicion.ancho !== null) {
				callback(
					[{ contentRect: { width: medicion.ancho } } as ResizeObserverEntry],
					{} as ResizeObserver,
				);
			}
		};
	}
	observe() {
		medicion.notificar?.();
	}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function informarAncho(ancho: number): void {
	medicion.ancho = ancho;
	medicion.notificar?.();
}

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches,
		media: consulta,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	};
}

function centroVertical(svg: SVGElement): { dibujo: number; cuadro: number } {
	const ys: number[] = [];
	for (const path of svg.querySelectorAll('path')) {
		const d = path.getAttribute('d') ?? '';
		const fichas = d.match(/[MLHVQmlhvq]|-?\d+(?:\.\d+)?/g) ?? [];
		for (let i = 0; i < fichas.length; i++) {
			const ficha = fichas[i];
			if (ficha === 'M' || ficha === 'L' || ficha === 'm' || ficha === 'l') {
				i += 2;
				ys.push(Number(fichas[i]));
			} else if (ficha === 'V' || ficha === 'v') {
				i += 1;
				ys.push(Number(fichas[i]));
			} else if (ficha === 'H' || ficha === 'h') {
				i += 1;
			} else if (ficha === 'Q' || ficha === 'q') {
				i += 4;
				ys.push(Number(fichas[i]));
			}
		}
	}
	for (const circulo of svg.querySelectorAll('circle')) {
		const cy = Number(circulo.getAttribute('cy'));
		const r = Number(circulo.getAttribute('r'));
		ys.push(cy - r, cy + r);
	}
	for (const rect of svg.querySelectorAll('rect')) {
		if (rect.classList.contains('lente')) continue;
		const y = Number(rect.getAttribute('y'));
		const alto = Number(rect.getAttribute('height'));
		ys.push(y, y + alto);
	}
	const cuadro = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
	return {
		dibujo: (Math.min(...ys) + Math.max(...ys)) / 2,
		cuadro: cuadro[1]! + cuadro[3]! / 2,
	};
}

describe('FiguraEjercicio', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		compas.visible = null;
		compas.consultas = 0;
		estadoPiloto.actual = null;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('sin panel, el dibujo entero queda centrado en altura', () => {
		for (const id of ['ej-070-core-plancha', 'ej-040-squat-sentadilla']) {
			document.body.innerHTML = '';
			instancia = mount(FiguraEjercicio, { target: document.body, props: { id } });
			flushSync();
			const svg = document.body.querySelector('svg') as SVGElement;
			const centros = centroVertical(svg);
			expect(Math.abs(centros.dibujo - centros.cuadro), `figura ${id}`).toBeLessThan(3);
			unmount(instancia);
		}
		instancia = undefined as unknown as ReturnType<typeof mount>;
	});

	it('queda fuera del árbol accesible y con un id sin figura no dibuja', () => {
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID } });
		flushSync();

		const svg = document.querySelector('svg');
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('role')).toBeNull();
		expect(svg?.querySelector('title')).toBeNull();
		expect(svg?.querySelectorAll('path, rect, circle').length).toBeGreaterThan(0);

		unmount(instancia);
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'ej-sin-figura' },
		});
		flushSync();
		expect(document.querySelector('svg')).toBeNull();
	});

	it('con movimiento reducido no cambia y sin él cambia', async () => {
		localStorage.setItem('animaciones', 'sistema');
		vi.useFakeTimers();
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(true, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		const props = { id: ID, panel: true, animada: true };

		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const alMontar = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).toBe(alMontar);

		unmount(instancia);
		matchMedia.mockImplementation((consulta: string) => respuestaMedia(false, consulta));
		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const primero = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).not.toBe(primero);
	});

	it('con quitar animaciones en la app y el sistema sin reducir, la figura queda fija', async () => {
		vi.useFakeTimers();
		localStorage.setItem('animaciones', 'desactivadas');
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(false, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		const props = { id: ID, panel: true, animada: true };

		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const alMontar = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).toBe(alMontar);
	});
});

describe('la figura sobre la tarima', () => {
	const fuente = readFileSync('src/lib/components/FiguraEjercicio.svelte', 'utf-8');
	const cuerpo = readFileSync('src/lib/components/CuerpoPersonaje.svelte', 'utf-8');

	it('el filete del brazo toma el fondo y el apoyo toma su superficie', () => {
		expect(cuerpo).toMatch(/\.filete\s*\{[^}]*fill:\s*var\(--personaje-color-fondo\)/);
		expect(fuente).toMatch(/\.sol\s*\{[^}]*fill:\s*var\(--figura-apoyo,\s*var\(--color-surface-raised\)\)/);
	});
});

describe('la figura sigue el compás de la serie', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function postura(svg: SVGElement): string | null | undefined {
		return svg.querySelector('path.tro')?.getAttribute('d');
	}

	it('con ritmo la postura va a los golpes y el estallido aparece en el bombo', async () => {
		vi.useFakeTimers();
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(2, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(16);
		flushSync();
		const alEmpezar = postura(svg);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();

		await vi.advanceTimersByTimeAsync(984);
		flushSync();
		expect(postura(svg)).not.toBe(alEmpezar);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();

		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(svg.querySelector('.ritmo-onda')).not.toBeNull();
		await vi.advanceTimersByTimeAsync(16);
		flushSync();
		// El cuadro no cae en el mismo milisegundo del ciclo: misma postura, a menos de medio punto.
		const numeros = (d: string | null | undefined): number[] => (d?.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
		const inicio = numeros(alEmpezar);
		expect(numeros(postura(svg)).every((n, i) => Math.abs(n - inicio[i]!) < 0.5)).toBe(true);
		expect(compas.consultas).toBeGreaterThan(50);
		expect(instancia).toBeDefined();
	});

	it('el estallido se centra entre cadera y hombro y no se recorta en el cuadro', async () => {
		vi.useFakeTimers();
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();

		const z = esqueleto(FIGURAS[ID]!, 0);
		const medio = [(z.cadera[0] + z.hombro[0]) / 2, (z.cadera[1] + z.hombro[1]) / 2];
		const onda = svg.querySelector('circle.ritmo-onda') as SVGCircleElement;
		const aro = svg.querySelector('circle.ritmo-aro') as SVGCircleElement;
		const chispa = svg.querySelector('line.ritmo-chispa') as SVGLineElement;
		expect(onda).not.toBeNull();
		expect(aro).not.toBeNull();
		expect(chispa).not.toBeNull();
		expect(Number(onda.getAttribute('cx')), 'onda en la cadera').not.toBeCloseTo(z.cadera[0], 1);
		expect(Number(onda.getAttribute('cx'))).toBeCloseTo(medio[0], 3);
		expect(Number(onda.getAttribute('cy'))).toBeCloseTo(medio[1], 3);
		expect(Number(aro.getAttribute('cx'))).toBeCloseTo(medio[0], 3);
		expect(Number(aro.getAttribute('cy'))).toBeCloseTo(medio[1], 3);
		expect(Number(chispa.getAttribute('y1'))).toBeCloseTo(medio[1], 3);
		expect(svg.style.overflow).toBe('visible');
	});

	it('sin compás la figura se queda donde está y la onda desaparece', async () => {
		vi.useFakeTimers();
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(1010);
		flushSync();
		const enLaMitad = postura(svg);
		compas.visible = null;
		await vi.advanceTimersByTimeAsync(1010);
		flushSync();
		expect(postura(svg)).toBe(enLaMitad);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();
	});

	it('al volver el compás la postura lejana se alcanza en 200 ms', async () => {
		vi.useFakeTimers();
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(1010);
		flushSync();
		const lejana = postura(svg);
		const inicio = performance.now();
		compas.visible = { ceroMs: inicio, golpes: partituraDeRitmo(1, 2) };
		await vi.advanceTimersByTimeAsync(100);
		flushSync();
		const intermedia = postura(svg);
		expect(intermedia).not.toBe(lejana);
		await vi.advanceTimersByTimeAsync(120);
		flushSync();
		expect(postura(svg)).not.toBe(intermedia);
	});

	it('sin movimiento no hay cambio ni onda, y sin ritmo el dibujo es el de siempre', async () => {
		vi.useFakeTimers();
		localStorage.setItem('animaciones', 'desactivadas');
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		const quieto = svg.outerHTML;
		await vi.advanceTimersByTimeAsync(2020);
		flushSync();
		expect(svg.outerHTML).toBe(quieto);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();

		unmount(instancia);
		localStorage.clear();
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID, panel: true } });
		flushSync();
		const sinRitmo = (document.querySelector('svg') as SVGElement).outerHTML;
		await vi.advanceTimersByTimeAsync(2020);
		flushSync();
		expect((document.querySelector('svg') as SVGElement).outerHTML).toBe(sinRitmo);
	});

	it('con libre la postura hace un ciclo en los segundos por repetición sin impactos', async () => {
		vi.useFakeTimers();
		compas.consultas = 0;
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'libre', segPorRep: 2 },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(16);
		flushSync();
		const inicial = postura(svg);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();
		expect(svg.querySelector('.ritmo-aro')).toBeNull();
		await vi.advanceTimersByTimeAsync(984);
		flushSync();
		expect(postura(svg)).not.toBe(inicial);
		expect(svg.querySelector('.ritmo-onda')).toBeNull();
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(postura(svg)).toBe(inicial);
		expect(compas.consultas).toBe(0);
	});

	it('sin movimiento el ciclo libre no corre', async () => {
		vi.useFakeTimers();
		localStorage.setItem('animaciones', 'desactivadas');
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, ritmo: 'libre', segPorRep: 2 },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		const quieto = svg.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(svg.outerHTML).toBe(quieto);
	});
});

describe('la figura en la pantalla de la serie', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		vi.useFakeTimers();
		establecerCatalogo([ejercicioBase({ id: ID, nombre: 'Sentadilla de prueba' })]);
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		compas.visible = null;
		localStorage.clear();
		vi.useRealTimers();
	});

	function sesion(): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: 0,
			plan: [{
				ejercicio_id: ID, series: 2, reps_objetivo: 6, rir_objetivo: 2, descanso_segundos: 60,
			}],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	}

	function montar(estado: unknown): SVGElement {
		estadoPiloto.actual = estado;
		instancia = mount(EjercicioSesion, {
			target: document.body,
			props: {
				sesion: sesion(),
				onAbrirCambio: () => {},
				onReportarDolor: () => {},
				onTerminarSesion: () => {},
				onSerieTerminada: () => {},
				onCronometroParado: () => {},
			},
		});
		flushSync();
		return document.querySelector('svg[style*="--personaje-grosor-cinta"]') as SVGElement;
	}

	it('con el piloto en ritmo la figura manda en la tarima y sigue los golpes', async () => {
		const svg = montar({ accion: 'ritmo', repeticion: 1, total: 6, enPausa: false, ciclo: 1 });
		expect(svg.getAttribute('width')).toBe('100%');
		expect(svg.getAttribute('height')).toBeNull();
		await vi.advanceTimersByTimeAsync(16);
		flushSync();
		const alEmpezar = posturaDe(svg);
		await vi.advanceTimersByTimeAsync(984);
		flushSync();
		expect(posturaDe(svg)).not.toBe(alEmpezar);
	});

	it('en pausa y en la cuenta la figura queda quieta aunque haya compás', async () => {
		for (const estado of [
			{ accion: 'ritmo', repeticion: 1, total: 6, enPausa: true, ciclo: 1 },
			{ accion: 'preparar', restantes: 5, duracion: 10, enPausa: false, ciclo: 1 },
		]) {
			if (instancia) unmount(instancia);
			document.body.innerHTML = '';
			const svg = montar(estado);
			const inicial = posturaDe(svg);
			await vi.advanceTimersByTimeAsync(1010);
			flushSync();
			expect(posturaDe(svg), JSON.stringify(estado)).toBe(inicial);
			expect(svg.querySelector('.ritmo-onda')).toBeNull();
		}
	});

	function posturaDe(svg: SVGElement): string | null | undefined {
		return svg.querySelector('path.tro')?.getAttribute('d');
	}
});

describe('el personaje de la figura', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function numerosDe(d: string): number[] {
		return (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
	}

	function vertice(path: Element, indice: number): Punto {
		const numeros = numerosDe(path.getAttribute('d') ?? '');
		return [numeros[indice * 2]!, numeros[indice * 2 + 1]!];
	}

	function redondear(p: Punto): Punto {
		return [+p[0].toFixed(1), +p[1].toFixed(1)];
	}

	function reposo(id: string, k: number, cinta: number): Punto {
		const f = FIGURAS[id]!;
		return redondear(personaje(esqueleto(f, k), f).cintas[cinta]!.fin);
	}

	it('de perfil lleva vincha con contorno fino, dos cintas y anteojos oscuros', () => {
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID, panel: true } });
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		expect(svg.querySelectorAll('.vincha')).toHaveLength(1);
		expect(svg.querySelectorAll('.vincha-filete')).toHaveLength(0);
		expect(svg.querySelectorAll('.cinta')).toHaveLength(2);
		expect(svg.querySelectorAll('.lente')).toHaveLength(1);
		expect(svg.querySelectorAll('.reflejo')).toHaveLength(1);
		expect(svg.querySelectorAll('.patilla')).toHaveLength(1);
		expect(svg.querySelectorAll('.patilla-filete')).toHaveLength(0);
		expect(svg.querySelectorAll('.ojo')).toHaveLength(0);
		const vincha = svg.querySelector('.vincha') as SVGPathElement;
		expect(vincha.style.strokeWidth).toBe(String(ESTILO_PERSONAJE.vincha.filete));
		const lente = svg.querySelector('.lente') as SVGRectElement;
		expect(lente.style.strokeWidth).toBe(String(ESTILO_PERSONAJE.lentePerfil.borde));
		const fuente = readFileSync('src/lib/components/CabezaPersonaje.svelte', 'utf-8');
		expect(fuente).toMatch(/\.cinta\s*\{[^}]*stroke:\s*var\(--color-kin-ropa\)/);
		expect(fuente).toMatch(/\.vincha\s*\{[^}]*fill:\s*var\(--color-kin-ropa\)/);
		expect(fuente).toMatch(/\.lente\s*\{[^}]*fill:\s*var\(--color-lente\)[^}]*stroke:\s*var\(--personaje-color-fondo\)[^}]*paint-order:\s*stroke/);
		expect(fuente).toMatch(/\.patilla\s*\{[^}]*stroke:\s*var\(--color-lente\)/);
		expect(fuente).toMatch(/\.reflejo\s*\{[^}]*stroke:\s*var\(--personaje-color-fondo\)/);
		expect(fuente).not.toMatch(/\.ojo\s*\{/);
		expect(fuente).not.toMatch(/\.vincha-filete\s*\{/);
		expect(fuente).not.toMatch(/\.patilla-filete\s*\{/);
	});

	it('la patilla va por debajo de la vincha y el reflejo sobre el lente', () => {
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID, panel: true } });
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		const orden = Array.from(svg.querySelectorAll('path, circle, rect'))
			.map((elemento) => elemento.getAttribute('class') ?? '');
		const indice = (nombre: string): number =>
			orden.findIndex((clases) => clases.split(/\s+/).includes(nombre));
		expect(indice('patilla')).toBeLessThan(indice('vincha'));
		expect(indice('lente')).toBeGreaterThan(indice('vincha'));
		expect(indice('reflejo')).toBeGreaterThan(indice('lente'));
	});

	it('los grosores y colores del personaje llegan al SVG desde el estilo', () => {
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID, panel: true } });
		flushSync();
		const estilo = (document.querySelector('svg') as SVGElement).getAttribute('style') ?? '';
		const esperado: Record<string, string | number> = {
			'--personaje-grosor-cinta': ESTILO_PERSONAJE.cintas.grosor,
			'--personaje-color-fondo': ESTILO_PERSONAJE.colores.fondo,
		};
		for (const [nombre, valor] of Object.entries(esperado)) {
			expect(estilo, nombre).toContain(`${nombre}: ${valor}`);
		}
	});

	it('la cabeza la dibuja su componente en el lugar del dibujo', () => {
		const cuerpo = readFileSync('src/lib/components/CuerpoPersonaje.svelte', 'utf-8');
		expect(cuerpo).toMatch(/import CabezaPersonaje from '\.\/CabezaPersonaje\.svelte'/);
		expect(cuerpo).toMatch(/<CabezaPersonaje \{z\} f=\{figura\} \{movimiento\} \{nivel\} \/>/);
	});

	it('de frente lleva dos lentes con puente y reflejo, y ninguna cinta', () => {
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'ej-030-pull-v-dead-hang', panel: true },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		expect(svg.querySelectorAll('.lente')).toHaveLength(2);
		expect(svg.querySelectorAll('.puente')).toHaveLength(1);
		expect(svg.querySelectorAll('.reflejo')).toHaveLength(2);
		expect(svg.querySelectorAll('.cinta')).toHaveLength(0);
		expect(svg.querySelectorAll('.vincha')).toHaveLength(1);
		expect(svg.querySelectorAll('.ojo')).toHaveLength(0);
	});

	it('con animación la punta de la cinta se atrasa y al terminar vuelve al reposo', async () => {
		vi.useFakeTimers();
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(false, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, animada: true },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		const enMovimiento = vertice(svg.querySelectorAll('path.cinta')[1]!, 2);
		expect(enMovimiento).not.toEqual(reposo(ID, 1, 1));
		await vi.advanceTimersByTimeAsync(5000);
		flushSync();
		expect(vertice(svg.querySelectorAll('path.cinta')[1]!, 2)).toEqual(reposo(ID, 1, 1));
	});

	it('sin movimiento la cinta queda en reposo aunque pidan animación', async () => {
		vi.useFakeTimers();
		localStorage.setItem('animaciones', 'desactivadas');
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(false, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: ID, panel: true, animada: true },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		const cinta = svg.querySelectorAll('path.cinta')[1]!;
		expect(vertice(cinta, 2)).toEqual(reposo(ID, 1, 1));
		const f = FIGURAS[ID]!;
		const control = personaje(esqueleto(f, 1), f).cintas[1]!.control;
		expect(vertice(cinta, 1)).toEqual(redondear(control));
	});

	it('la vincha, las cintas y los anteojos caben en el cuadro de todas las figuras', () => {
		for (const id of Object.keys(FIGURAS)) {
			if (instancia) unmount(instancia);
			document.body.innerHTML = '';
			instancia = mount(FiguraEjercicio, { target: document.body, props: { id, panel: true } });
			flushSync();
			const svg = document.querySelector('svg') as SVGElement;
			const [vx, vy, ancho, alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
			const puntos: { punto: Punto; nombre: string }[] = [];
			for (const el of svg.querySelectorAll(
				'path.vincha, path.cinta, path.patilla, path.puente',
			)) {
				const nombre = el.getAttribute('class') ?? '';
				const fichas = (el.getAttribute('d') ?? '').match(/[MLQ]|-?\d+(?:\.\d+)?/g) ?? [];
				for (let i = 0; i < fichas.length;) {
					const orden = fichas[i];
					if (orden === 'M' || orden === 'L') {
						puntos.push({ punto: [Number(fichas[i + 1]), Number(fichas[i + 2])], nombre });
						i += 3;
					} else if (orden === 'Q') {
						puntos.push({ punto: [Number(fichas[i + 3]), Number(fichas[i + 4])], nombre });
						i += 5;
					} else {
						i++;
					}
				}
			}
			const figura = FIGURAS[id]!;
			const personajeActual = personaje(esqueleto(figura, 1), figura);
			const lente = personajeActual.lente;
			const puntosLente = lente.tipo === 'perfil'
				? [...lente.contorno, ...lente.reflejo, ...lente.patilla]
				: [...lente.contorno.flat(), ...lente.reflejos.flat(), ...lente.puente];
			for (const punto of puntosLente) puntos.push({ punto, nombre: 'lente' });
			for (const { punto: [x, y], nombre } of puntos) {
				expect(x, `${id} ${nombre}: x fuera del cuadro`).toBeGreaterThanOrEqual(vx!);
				expect(x, `${id} ${nombre}: x fuera del cuadro`).toBeLessThanOrEqual(vx! + ancho!);
				expect(y, `${id} ${nombre}: y fuera del cuadro`).toBeGreaterThanOrEqual(vy!);
				expect(y, `${id} ${nombre}: y fuera del cuadro`).toBeLessThanOrEqual(vy! + alto!);
			}
		}
	});
});

describe('el dibujo de cada figura queda fijo', () => {
	function sinMarcasDeCompilacion(svg: SVGElement): string {
		const copia = svg.cloneNode(true) as SVGElement;
		const estilo = (copia.getAttribute('style') ?? '')
			.split(';')
			.map((parte) => parte.trim())
			.filter((parte) => parte && !parte.startsWith('--'))
			.join(';');
		if (estilo) copia.setAttribute('style', estilo);
		else copia.removeAttribute('style');
		for (const elemento of [copia, ...Array.from(copia.querySelectorAll('*'))]) {
			const clases = (elemento.getAttribute('class') ?? '')
				.split(/\s+/)
				.filter((clase) => clase && !clase.startsWith('svelte-'))
				.join(' ');
			if (clases) elemento.setAttribute('class', clases);
			else elemento.removeAttribute('class');
			const atributos = Array.from(elemento.attributes)
				.map((atributo) => [atributo.name, atributo.value] as const)
				.sort(([a], [b]) => a.localeCompare(b));
			for (const atributo of Array.from(elemento.attributes)) {
				elemento.removeAttribute(atributo.name);
			}
			for (const [nombre, valor] of atributos) elemento.setAttribute(nombre, valor);
		}
		const walker = document.createTreeWalker(copia, NodeFilter.SHOW_COMMENT);
		const comentarios: Comment[] = [];
		while (walker.nextNode()) comentarios.push(walker.currentNode as Comment);
		for (const comentario of comentarios) comentario.remove();
		return copia.outerHTML;
	}

	it('en las dos posturas, sin movimiento, el SVG coincide con la instantánea', () => {
		const dibujos: Record<string, string> = {};
		for (const id of Object.keys(FIGURAS)) {
			for (const k of [0, 1]) {
				const f = FIGURAS[id]!;
				const icono = f.icono;
				f.icono = k === 0 ? 'inicio' : undefined;
				try {
					document.body.innerHTML = '';
					const instancia = mount(FiguraEjercicio, {
						target: document.body,
						props: { id, panel: true },
					});
					flushSync();
					dibujos[`${id} postura ${k}`] = sinMarcasDeCompilacion(
						document.querySelector('svg') as SVGElement,
					);
					unmount(instancia);
				} finally {
					f.icono = icono;
				}
			}
		}
		expect(dibujos).toMatchSnapshot();
	});
});

describe('el detalle del personaje según su ancho en pantalla', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		medicion.ancho = null;
		medicion.notificar = null;
		vi.stubGlobal('ResizeObserver', undefined);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		medicion.ancho = null;
		medicion.notificar = null;
		vi.unstubAllGlobals();
	});

	function montar(ancho?: number): SVGElement {
		if (ancho !== undefined) vi.stubGlobal('ResizeObserver', ResizeObserverStub);
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID } });
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		if (ancho !== undefined) {
			informarAncho(ancho);
			flushSync();
		}
		return svg;
	}

	function cuantos(svg: SVGElement, clase: string): number {
		return svg.querySelectorAll(`.${clase}`).length;
	}

	it('sin forma de medir, la figura sin panel queda chica', () => {
		const svg = montar();
		expect(cuantos(svg, 'vincha')).toBe(1);
		expect(cuantos(svg, 'lente')).toBe(1);
		expect(cuantos(svg, 'cinta')).toBe(1);
		expect(cuantos(svg, 'reflejo')).toBe(0);
		expect(cuantos(svg, 'patilla')).toBe(0);
	});

	it('a 100 píxeles la figura muestra dos cintas y patilla, pero no reflejo', () => {
		const svg = montar(100);
		expect(cuantos(svg, 'cinta')).toBe(2);
		expect(cuantos(svg, 'patilla')).toBe(1);
		expect(cuantos(svg, 'reflejo')).toBe(0);
		expect(cuantos(svg, 'lente')).toBe(1);
	});

	it('a 300 píxeles la figura muestra todo', () => {
		const svg = montar(300);
		expect(cuantos(svg, 'cinta')).toBe(2);
		expect(cuantos(svg, 'patilla')).toBe(1);
		expect(cuantos(svg, 'reflejo')).toBe(1);
		expect(cuantos(svg, 'vincha')).toBe(1);
		expect(cuantos(svg, 'lente')).toBe(1);
	});

	it('al encogerse la figura pasa del nivel grande al chico', () => {
		const svg = montar(300);
		expect(cuantos(svg, 'reflejo')).toBe(1);
		informarAncho(50);
		flushSync();
		expect(cuantos(svg, 'cinta')).toBe(1);
		expect(cuantos(svg, 'patilla')).toBe(0);
		expect(cuantos(svg, 'reflejo')).toBe(0);
	});
});

describe('las variables del dibujo', () => {
	it('toda variable --personaje-* usada está definida y toda la definida se usa', () => {
		const rutas = [
			'src/lib/components/CabezaPersonaje.svelte',
			'src/lib/components/CuerpoPersonaje.svelte',
			'src/lib/components/EfectosGolpe.svelte',
			'src/lib/components/FiguraEjercicio.svelte',
		];
		const fuentes = rutas.map((ruta) => readFileSync(ruta, 'utf-8'));
		const definidas = new Set(
			[...fuentes[3]!.matchAll(/style:--personaje-[\w-]+/g)]
				.map((m) => m[0].slice('style:'.length)),
		);
		const usadas = new Set<string>();
		for (const fuente of fuentes) {
			for (const m of fuente.matchAll(/var\(--personaje-[\w-]+\)/g)) {
				usadas.add(m[0].slice('var('.length, -1));
			}
		}
		expect([...usadas].filter((v) => !definidas.has(v)), 'usadas sin definir').toEqual([]);
		expect([...definidas].filter((v) => !usadas.has(v)), 'definidas sin usar').toEqual([]);
	});
});

describe('dónde se dibuja cada parte de Kin', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function dibujar(props: { id: string; animada?: boolean }): SVGElement {
		document.body.innerHTML = '';
		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		return document.querySelector('svg') as SVGElement;
	}

	function indice(svg: SVGElement, clase: string, ultimo = false): number {
		const indices = Array.from(svg.querySelectorAll('*')).flatMap((elemento, i) =>
			elemento.classList.contains(clase) ? [i] : []);
		return ultimo ? indices[indices.length - 1]! : indices[0]!;
	}

	it('de frente los dos brazos pasan por delante de la cabeza', () => {
		const svg = dibujar({ id: 'ej-030-pull-v-dead-hang' });
		const cabeza = indice(svg, 'cab');
		expect(indice(svg, 'brazo-cerca')).toBeGreaterThan(cabeza);
		expect(indice(svg, 'brazo-lejos')).toBeGreaterThan(cabeza);
	});

	it('al levantar el brazo cercano, este pasa por delante de la cabeza', async () => {
		vi.useFakeTimers();
		const svg = dibujar({ id: idDeGesto('pie', 'estirar'), animada: true });
		expect(indice(svg, 'brazo-cerca')).toBeLessThan(indice(svg, 'cab'));
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		expect(indice(svg, 'brazo-cerca', true)).toBeGreaterThan(indice(svg, 'cab'));
	});

	it('el cuadro contiene la cabeza y su vincha en todas las figuras', () => {
		for (const [id, f] of Object.entries({ ...FIGURAS, ...POSICIONES_KIN })) {
			const svg = dibujar({ id });
			const [vx, vy, ancho, alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
			const cabeza = svg.querySelector('circle.cab') as SVGCircleElement;
			const cx = Number(cabeza.getAttribute('cx'));
			const cy = Number(cabeza.getAttribute('cy'));
			const radio = Number(cabeza.getAttribute('r'));
			expect(cx - radio, `${id} izquierda`).toBeGreaterThanOrEqual(vx! - 0.1);
			expect(cx + radio, `${id} derecha`).toBeLessThanOrEqual(vx! + ancho! + 0.1);
			expect(cy - radio, `${id} arriba`).toBeGreaterThanOrEqual(vy! - 0.1);
			expect(cy + radio, `${id} abajo`).toBeLessThanOrEqual(vy! + alto! + 0.1);
			expect(f).toBeDefined();
		}
	});
});
