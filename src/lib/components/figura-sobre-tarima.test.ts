// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import DemostracionEjercicio from './DemostracionEjercicio.svelte';
import EjercicioSesion from './EjercicioSesion.svelte';
import EscenarioKin from './EscenarioKin.svelte';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { escenaDeInicio } from '$lib/kin/escena';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import type { SesionEnCurso } from '$lib/motor/schema';

const CON_SUELO = ['ej-001-push-h-flexion-pared', 'ej-032-pull-v-dominada-negativa'];
const SIN_SUELO = ['ej-030-pull-v-dead-hang', 'ej-031-pull-v-retraccion-escapular'];
const SUELO: Record<string, number> = {
	'ej-001-push-h-flexion-pared': 91,
	'ej-032-pull-v-dominada-negativa': 110,
};

const estadoPiloto = vi.hoisted(() => ({ actual: null as unknown }));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		obtenerEstado: () => estadoPiloto.actual,
		registrarDestino: () => {},
		entrarSiCorresponde: () => {},
		vigilarSegundoPlano: () => () => {},
		modo: () => 'manual',
		enPausa: () => false,
	},
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('la figura sobre la tarima', () => {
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

	function dibujar(id: string, sobreTarima: boolean): SVGElement {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		instancia = sobreTarima
			? mount(DemostracionEjercicio, { target: document.body, props: { id } })
			: mount(FiguraEjercicio, { target: document.body, props: { id, panel: true } });
		flushSync();
		return (sobreTarima
			? document.querySelector('.cuerpo > svg')
			: document.querySelector('svg')) as SVGElement;
	}

	function bordeInferior(svg: SVGElement): number {
		const [, y, , alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
		return y! + alto!;
	}

	function lineasHorizontales(svg: SVGElement): string[] {
		return [...svg.querySelectorAll('path.ent')]
			.map((p) => p.getAttribute('d') ?? '')
			.filter((d) => {
				const m = d.match(/^M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)$/);
				return m !== null && m[2] === m[4];
			});
	}

	it('con suelo, el cuadro termina en la suela dentro de la tarima y no fuera', () => {
		for (const id of CON_SUELO) {
		const dentro = dibujar(id, true);
		expect(bordeInferior(dentro), id).toBe(SUELO[id]);
			expect(bordeInferior(dibujar(id, false)), id).not.toBe(SUELO[id]);
		}
	});

	it('con encuadrar y cuadroFijo, el borde de abajo se recorta hasta la suela', () => {
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: {
				escena: escenaDeInicio('lista', 'ej-001-push-h-flexion-pared', {
					nombre: 'Ana',
					estado: 'lista',
					ejercicio: 'flexión de rodillas',
					sesiones: 0,
					fechaPrimera: '3 de diciembre',
					entrenoHoy: false,
				}),
				texto: 'Hola',
			},
		});
		flushSync();
		const svg = document.querySelector('.cuerpo .figura svg') as SVGElement;
		expect(bordeInferior(svg)).toBe(91);
	});

	it('sin suelo, el cuadro termina donde terminaba fuera de la tarima', () => {
		for (const id of SIN_SUELO) {
			expect(bordeInferior(dibujar(id, true)), id).toBe(bordeInferior(dibujar(id, false)));
		}
	});

	it('la línea de suelo se dibuja fuera de la tarima y no dentro', () => {
		for (const id of CON_SUELO) {
			const fuera = lineasHorizontales(dibujar(id, false));
			const dentro = lineasHorizontales(dibujar(id, true));
			expect(fuera.length, id).toBeGreaterThan(0);
			expect(dentro, id).toEqual([]);
		}
	});

	it('la pared es un bloque ancho sobre la tarima y angosto en la lista', () => {
		const id = 'ej-001-push-h-flexion-pared';
		const sobreTarima = dibujar(id, true);
		const [vx, , ancho] = (sobreTarima.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
		const bloque = sobreTarima.querySelector('rect.muro');
		expect(bloque).not.toBeNull();
		const x = Number(bloque!.getAttribute('x'));
		const borde = x + Number(bloque!.getAttribute('width'));
		expect(x).toBe(79);
		expect(borde).toBeGreaterThan(vx! + ancho!);

		const enLista = dibujar(id, false).querySelector('rect.muro');
		expect(enLista).not.toBeNull();
		expect(Number(enLista!.getAttribute('x'))).toBe(79);
		expect(Number(enLista!.getAttribute('width'))).toBe(14);
	});

	it('la guía de la serie va debajo de la tarima, fuera de la escena', () => {
		const id = 'ej-001-push-h-flexion-pared';
		establecerCatalogo([ejercicioBase({ id, nombre: 'Flexión de prueba' })]);
		estadoPiloto.actual = null;
		const sesion: SesionEnCurso = {
			tipo: 'FULL_BODY',
			fecha_inicio: 0,
			plan: [{ ejercicio_id: id, series: 2, reps_objetivo: 6, rir_objetivo: 2, descanso_segundos: 60 }],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
		instancia = mount(EjercicioSesion, {
			target: document.body,
			props: {
				sesion,
				onAbrirCambio: () => {},
				onReportarDolor: () => {},
				onTerminarSesion: () => {},
				onSerieTerminada: () => {},
				onCronometroParado: () => {},
			},
		});
		flushSync();

		const tarima = document.querySelector('[style*="--figura-fondo"]') as HTMLElement;
		const cuerpo = tarima.querySelector('.cuerpo') as HTMLElement;
		const pie = tarima.querySelector('.pie') as HTMLElement;
		expect(cuerpo.querySelector('[data-estado]')).toBeNull();
		expect(pie.querySelector('[data-estado]')).not.toBeNull();
		establecerCatalogo([]);
	});
});
