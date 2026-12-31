// @vitest-environment jsdom
//
// Pantalla de un movimiento: las filas se mudan aquí desde la pestaña, en el
// orden de la cadena, con dos listas en abdomen. Al volver del detalle el foco
// y el scroll vuelven a la fila de origen registrada en `movimiento`.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaMovimiento from './+page.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import {
	registrarOrigenDetalle,
	leerOrigenDetalle,
	limpiarOrigenDetalle,
} from '$lib/a11y/origen-detalle.svelte';

const estadoMock = vi.hoisted(() => ({
	patron: 'PUSH_H',
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) =>
		params ? ruta.replace('[patron]', params.patron ?? '').replace('[id]', params.id ?? '') : ruta,
}));

vi.mock('$app/state', () => ({
	page: { get params() { return { patron: estadoMock.patron }; } },
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

const ejercicioCatalogo = (catalogoRaw as { ejercicios: { id: string; patron: string }[] }).ejercicios;
const primerEjercicio = ejercicioCatalogo[0];
const PUSH_H_IDS = ejercicioCatalogo.filter((e) => e.patron === 'PUSH_H').map((e) => e.id);
const ESTANDAR = 'ej-004-push-h-flexion-estandar';

describe('Pantalla del movimiento', () => {
	let instancia: ReturnType<typeof mount>;
	let scrollCalls: unknown[][];

	function montar(patron = 'PUSH_H'): void {
		estadoMock.patron = patron;
		instancia = mount(PaginaMovimiento, { target: document.body });
		flushSync();
	}

	function normalizar(texto: string | null | undefined): string {
		return (texto ?? '').replace(/\s+/g, ' ').trim();
	}

	function fila(id: string): HTMLButtonElement {
		const boton = document.getElementById(`ej-${id}`);
		expect(boton, `fila para ${id}`).not.toBeNull();
		return boton as HTMLButtonElement;
	}

	function segundaLinea(id: string): string {
		return normalizar(fila(id).querySelectorAll('span.block')[1]?.textContent);
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
		limpiarOrigenDetalle('movimiento');
		limpiarOrigenDetalle('biblioteca');
		scrollCalls = [];
		estadoMock.gotoMock.mockReset();
		Element.prototype.scrollIntoView = (opciones?: unknown) => {
			scrollCalls.push([opciones]);
		};
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('las filas van de la más fácil a la más exigente', () => {
		montar();

		const nombres = [...document.body.querySelectorAll('button[id^="ej-"] span.block:first-child')]
			.map((s) => s.textContent?.trim());
		expect(nombres).toEqual([
			'Flexión en pared',
			'Flexión inclinada en superficie firme',
			'Flexión de rodillas',
			'Flexión estándar',
		]);
	});

	it('abdomen muestra un encabezado por cadena y los demás movimientos ninguno', () => {
		montar('CORE');

		const encabezados = [...document.body.querySelectorAll('h2')].map((h) => h.textContent?.trim());
		expect(encabezados).toEqual([
			'De Plancha de rodillas a Cuerpo hueco',
			'De Extensión cruzada en cuatro apoyos a Plancha lateral',
		]);
		const listas = [...document.body.querySelectorAll('ul.grupo-filas')];
		expect(listas).toHaveLength(2);
		expect(listas.map((l) => l.querySelectorAll(':scope > li').length)).toEqual([3, 3]);
		expect(normalizar(document.querySelector('p')?.textContent)).toBe('De la más fácil a la más exigente.');

		unmount(instancia);
		montar('PUSH_H');
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);
		expect(document.body.querySelectorAll('ul.grupo-filas')).toHaveLength(1);
	});

	it('un movimiento inexistente dice que no se encontró', () => {
		montar('NO_EXISTE');

		expect(document.querySelector('h1')?.textContent?.trim()).toBe('Movimiento no encontrado');
		expect(document.body.textContent).toContain('Este movimiento no está en el catálogo.');
		expect(document.body.querySelectorAll('button[id^="ej-"]')).toHaveLength(0);
	});

	it('tocar una fila registra el origen del ejercicio y navega al detalle', () => {
		montar();

		fila(ESTANDAR).click();
		flushSync();

		expect(leerOrigenDetalle('movimiento')).toBe(ESTANDAR);
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca/ej-004-push-h-flexion-estandar');
	});

	it('remonte con origen: foco y scroll en la fila de origen, origen consumido', () => {
		registrarOrigenDetalle(ESTANDAR, 'movimiento');
		montar();

		expect(document.activeElement).toBe(document.getElementById(`ej-${ESTANDAR}`));
		expect(scrollCalls).toEqual([[{ block: 'center' }]]);
		expect(leerOrigenDetalle('movimiento')).toBeNull();
	});

	it('sin origen: foco en el h1 y Volver lleva a la pestaña', () => {
		montar();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
		document.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		flushSync();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca');
	});

	it('Volver con origen biblioteca va a la pestaña sin history.back y conserva el origen', () => {
		const backSpy = vi.spyOn(history, 'back').mockImplementation(() => {});
		registrarOrigenDetalle('PUSH_H', 'biblioteca');
		montar();

		document.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca');
		expect(backSpy).not.toHaveBeenCalled();
		expect(leerOrigenDetalle('biblioteca')).toBe('PUSH_H');
		backSpy.mockRestore();
	});

	it('Volver sin origen biblioteca va a la pestaña', () => {
		const backSpy = vi.spyOn(history, 'back').mockImplementation(() => {});
		montar();

		document.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca');
		expect(backSpy).not.toHaveBeenCalled();
		backSpy.mockRestore();
	});

	it('Volver sin origen biblioteca ignora un origen movimiento sin consumir', () => {
		const backSpy = vi.spyOn(history, 'back').mockImplementation(() => {});
		montar();
		registrarOrigenDetalle(ESTANDAR, 'movimiento');

		document.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca');
		expect(backSpy).not.toHaveBeenCalled();
		expect(leerOrigenDetalle('movimiento')).toBe(ESTANDAR);
		backSpy.mockRestore();
	});

	it('origen sin elemento en el DOM: foco en el h1, sin excepcion', () => {
		registrarOrigenDetalle('ej-inexistente', 'movimiento');
		montar();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
	});

	it('la figura no sobresale de una columna de a lo sumo 3 rem y el nombre no se parte con guion', () => {
		montar();

		const boton = document.getElementById(`ej-${primerEjercicio.id}`) as HTMLElement;
		const figura = boton.firstElementChild as HTMLElement;
		expect(figura.className).toMatch(/w-\[18%\]/);
		expect(figura.className).toMatch(/max-w-\[3rem\]/);
		expect(figura.className).not.toMatch(/max-w-\[18%\]/);
		const dibujo = boton.querySelector('svg') as SVGElement;
		expect(dibujo.getAttribute('class')).toMatch(/max-w-full/);
		expect(dibujo.getAttribute('class')).toMatch(/h-auto/);
		for (const filaBoton of document.body.querySelectorAll<HTMLElement>('button[id^="ej-"]')) {
			const nombre = filaBoton.querySelector('span.block') as HTMLElement;
			expect(nombre.className).not.toMatch(/hyphens-auto/);
			expect(nombre.className).toMatch(/break-words/);
			expect(nombre.className).not.toMatch(/overflow-wrap:anywhere/);
		}
	});

	it('cada botón de ejercicio lleva id="ej-{id}" estable y único', () => {
		montar();

		const botones = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button[id^="ej-"]'));
		expect(botones.length).toBe(PUSH_H_IDS.length);
		const ids = botones.map((b) => b.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const ej of PUSH_H_IDS) {
			const boton = document.getElementById(`ej-${ej}`);
			expect(boton, `boton para ${ej}`).not.toBeNull();
			expect(boton?.tagName).toBe('BUTTON');
		}
	});

	it('compara la segunda línea entera con bloqueo y sin bloqueo', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: [] }));
		await db.estado_ejercicios.put({
			ejercicio_id: primerEjercicio.id,
			series_objetivo: 3,
			reps_objetivo: 10,
			bloqueado: true,
			razon_bloqueo: 'Dolor en hombros',
			fecha_bloqueo: Date.UTC(2026, 5, 10, 12, 0, 0),
			fecha_revision: Date.UTC(2026, 5, 10, 12, 0, 0),
			fecha_ultimo_uso: null,
		});
		montar();

		await vi.waitFor(() => {
			expect(segundaLinea(primerEjercicio.id)).toContain('En pausa por dolor');
		});
		expect(segundaLinea(primerEjercicio.id)).toBe('En pausa por dolor, nivel principiante');
		expect(segundaLinea(PUSH_H_IDS[1])).toBe('Superada, nivel principiante');
		expect(fila(primerEjercicio.id).getAttribute('aria-label')).toBe(
			'Flexión en pared, en pausa por dolor, nivel principiante'
		);
	});

	it('el nombre accesible de la fila lleva el nivel y no hay línea de cantidad', () => {
		montar();

		expect(fila(primerEjercicio.id).getAttribute('aria-label')).toBe('Flexión en pared, nivel principiante');
		const conteos = [...document.body.querySelectorAll('p')].filter((p) =>
			/^\d+ ejercicios$/.test(p.textContent?.trim() ?? '')
		);
		expect(conteos).toEqual([]);
	});

	it('cada fila sale de FilaEnlace con figura, título seminegrita y estado con color', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { [primerEjercicio.id]: 'ej-003-push-h-flexion-rodillas' },
		}));
		montar();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe('Variante actual, nivel principiante');
		});
		const filaActual = document.getElementById('ej-ej-003-push-h-flexion-rodillas');
		expect(filaActual?.className).toContain('fila-configuracion');
		expect(filaActual?.closest('ul')?.className).toContain('grupo-filas');
		expect(filaActual?.firstElementChild?.className).toContain('w-[18%]');
		const titulo = filaActual?.querySelector('span.block');
		expect(titulo?.className).toContain('font-semibold');
		expect(titulo?.className).toContain('break-words');
		const detalle = filaActual?.querySelectorAll('span.block')[1];
		expect(detalle?.querySelector('.font-bold.text-accion')?.textContent?.trim()).toBe('Variante actual');
		expect(filaActual?.querySelectorAll('svg')).toHaveLength(2);
	});

	it('cada fila dibuja su figura y la fila en pausa dibuja el candado', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: [] }));
		await db.estado_ejercicios.put({
			ejercicio_id: primerEjercicio.id,
			series_objetivo: 3,
			reps_objetivo: 10,
			bloqueado: true,
			razon_bloqueo: 'Dolor en hombros',
			fecha_bloqueo: Date.UTC(2026, 5, 10, 12, 0, 0),
			fecha_revision: Date.UTC(2026, 5, 10, 12, 0, 0),
			fecha_ultimo_uso: null,
		});
		montar();

		const dibujos = PUSH_H_IDS.map((ej) => {
			const svg = document.getElementById(`ej-${ej}`)?.querySelector('svg');
			expect(svg?.getAttribute('aria-hidden'), `figura para ${ej}`).toBe('true');
			return svg?.outerHTML;
		});
		expect(new Set(dibujos).size).toBe(PUSH_H_IDS.length);

		const bloqueado = fila(primerEjercicio.id);
		await vi.waitFor(() => {
			expect(bloqueado.textContent).toContain('En pausa por dolor');
		});
		const otro = fila(PUSH_H_IDS[1]);
		expect(bloqueado.querySelector('svg')?.outerHTML).not.toBe(otro.querySelector('svg')?.outerHTML);
		expect(bloqueado.getAttribute('aria-label')).toBe(
			'Flexión en pared, en pausa por dolor, nivel principiante',
		);
	});

	it('con la de rodillas como actual: superada, superada, actual y siguiente', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { [primerEjercicio.id]: 'ej-003-push-h-flexion-rodillas' },
		}));
		montar();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-001-push-h-flexion-pared')).toBe('Superada, nivel principiante');
		});
		expect(segundaLinea('ej-002-push-h-flexion-inclinada')).toBe('Superada, nivel principiante');
		expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe('Variante actual, nivel principiante');
		expect(segundaLinea(ESTANDAR)).toBe('Siguiente variante, nivel intermedio');

		const casos = [
			['ej-001-push-h-flexion-pared', 'Flexión en pared', 'superada, nivel principiante'],
			['ej-002-push-h-flexion-inclinada', 'Flexión inclinada en superficie firme', 'superada, nivel principiante'],
			['ej-003-push-h-flexion-rodillas', 'Flexión de rodillas', 'variante actual, nivel principiante'],
			[ESTANDAR, 'Flexión estándar', 'siguiente variante, nivel intermedio'],
		];
		for (const [id, nombre, visible] of casos) {
			expect(fila(id).getAttribute('aria-label')).toBe(`${nombre}, ${visible}`);
		}
	});

	it('más adelante y extremo de la cadena dicen la relación con la actual', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: { [primerEjercicio.id]: primerEjercicio.id } }));
		montar();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe('Más adelante, nivel principiante');
		});
		expect(segundaLinea(ESTANDAR)).toBe('Más adelante, nivel intermedio');
		expect(fila('ej-003-push-h-flexion-rodillas').getAttribute('aria-label')).toBe(
			'Flexión de rodillas, más adelante, nivel principiante',
		);
	});
});
