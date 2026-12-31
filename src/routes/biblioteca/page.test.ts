// @vitest-environment jsdom
//
// Pestaña Ejercicios: una fila por movimiento en el orden de PATRONES, con la
// variante que la persona usa en él. Al volver del movimiento el foco y el
// scroll vuelven a la fila registrada en `biblioteca`.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaBiblioteca from './+page.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import {
	registrarOrigenDetalle,
	leerOrigenDetalle,
	limpiarOrigenDetalle,
} from '$lib/a11y/origen-detalle.svelte';

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) =>
		params ? ruta.replace('[patron]', params.patron ?? '') : ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

const PATRONES = ['PUSH_H', 'PUSH_V', 'PULL_H', 'PULL_V', 'SQUAT', 'HINGE', 'UNILATERAL', 'CORE'];
const PUSH_H = 'ej-001-push-h-flexion-pared';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';
const PLANCHA_RODILLAS = 'ej-071-core-plancha-rodillas';
const PLANCHA = 'ej-070-core-plancha';
const EXTENSION_CRZ = 'ej-073-core-extension-cruzada';
const PLANCHA_LATERAL = 'ej-075-core-plancha-lateral';

function bloqueo(ejercicio_id: string) {
	return {
		ejercicio_id,
		series_objetivo: 3,
		reps_objetivo: 10,
		bloqueado: true,
		razon_bloqueo: 'Dolor en hombros',
		fecha_bloqueo: AHORA,
		fecha_revision: AHORA,
		fecha_ultimo_uso: null,
	};
}

describe('Pagina de la biblioteca', () => {
	let instancia: ReturnType<typeof mount>;
	let scrollCalls: unknown[][];

	function fila(patron: string): HTMLButtonElement {
		const boton = document.getElementById(`mov-${patron}`);
		expect(boton, `fila para ${patron}`).not.toBeNull();
		return boton as HTMLButtonElement;
	}

	function segundaLinea(patron: string): string {
		return (fila(patron).querySelectorAll('span.block')[1]?.textContent ?? '')
			.replace(/\s+/g, ' ')
			.trim();
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
		limpiarOrigenDetalle('biblioteca');
		limpiarOrigenDetalle('movimiento');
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

	it('ocho filas en el orden de PATRONES, en un solo grupo y sin encabezados', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const botones = [...document.body.querySelectorAll<HTMLButtonElement>('button[id^="mov-"]')];
		expect(botones.map((b) => b.id)).toEqual(PATRONES.map((p) => `mov-${p}`));
		expect(document.body.querySelectorAll('ul.grupo-filas')).toHaveLength(1);
		expect(botones[0]?.closest('ul')?.className).toContain('grupo-filas');
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);
		expect(document.body.querySelectorAll('button[id^="ej-"]')).toHaveLength(0);
	});

	it('la única parada añadida tras el título es el botón de Kin', async () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelector('[aria-label^="Kin: "]')).not.toBeNull();
		});

		const paradas = [...document.body.querySelectorAll('h1, button')];
		expect(paradas[0]?.tagName).toBe('H1');
		expect(paradas[1]?.getAttribute('aria-label')).toMatch(/^Kin: /);
		expect(document.body.querySelectorAll('[aria-label^="Kin: "]')).toHaveLength(1);
		expect(paradas[2]).toBe(fila('PUSH_H'));
	});

	it('tocar una fila registra el patrón y abre su pantalla', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		fila('PUSH_H').click();
		flushSync();

		expect(leerOrigenDetalle('biblioteca')).toBe('PUSH_H');
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca/movimiento/PUSH_H');
	});

	it('remonte con origen: foco y scroll en la fila de origen, origen consumido', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		fila('PUSH_H').click();
		flushSync();
		expect(leerOrigenDetalle('biblioteca')).toBe('PUSH_H');

		unmount(instancia);
		document.body.innerHTML = '';
		scrollCalls = [];
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(fila('PUSH_H'));
		expect(scrollCalls).toEqual([[{ block: 'center' }]]);
		expect(leerOrigenDetalle('biblioteca')).toBeNull();
	});

	it('sin origen: foco en el h1 de la lista', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
	});

	it('origen sin elemento en el DOM: foco en el h1, sin excepcion', () => {
		registrarOrigenDetalle('patron-inexistente', 'biblioteca');
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
	});

	it('sin perfil dice la cantidad de ejercicios de cada movimiento', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(segundaLinea('PUSH_H')).toBe('4 ejercicios');
		expect(segundaLinea('CORE')).toBe('6 ejercicios');
		expect(fila('PUSH_H').getAttribute('aria-label')).toBe('Empujar hacia delante, 4 ejercicios');
	});

	it('en el plan nombra la variante actual, y con dos cadenas las dos', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: {
				[PUSH_H]: ESTANDAR,
				[PLANCHA_RODILLAS]: PLANCHA,
				[EXTENSION_CRZ]: PLANCHA_LATERAL,
			},
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('PUSH_H')).toBe('Variante actual: Flexión estándar');
		});
		expect(segundaLinea('CORE')).toBe('Variantes actuales: Plancha abdominal y Plancha lateral');
		expect(fila('PUSH_H').getAttribute('aria-label')).toBe(
			'Empujar hacia delante, variante actual: Flexión estándar'
		);
		expect(fila('PUSH_H').querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		expect(fila('CORE').querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('sin anclaje: los dos movimientos de tirar dicen que requiere barra o anclaje', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: false }));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('PULL_H')).toBe('Fuera de tu plan: requiere barra o anclaje');
		});
		expect(segundaLinea('PULL_V')).toBe('Fuera de tu plan: requiere barra o anclaje');
	});

	it('con anclaje y muñecas: dice la zona y no dice barra ni anclaje', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: ['muñecas'] }));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('PUSH_H')).toBe('Fuera de tu plan: involucra muñecas');
		});
		expect(segundaLinea('PULL_H')).not.toContain('barra o anclaje');
	});

	it('dejado fuera dice la decisión', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { [PUSH_H]: RODILLAS },
			movimientos_fuera: [PUSH_H],
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('PUSH_H')).toBe('Fuera de tu plan por decisión tuya');
		});
		expect(fila('PUSH_H').getAttribute('aria-label')).toBe(
			'Empujar hacia delante, fuera de tu plan por decisión tuya'
		);
	});

	it('en pausa nombra la variante y dibuja el candado en lugar de la figura', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { [PUSH_H]: RODILLAS },
			tiene_anclaje: true,
			zonas_dolor_preexistente: [],
		}));
		await db.estado_ejercicios.put(bloqueo(RODILLAS));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('PUSH_H')).toBe('En pausa por dolor: Flexión de rodillas');
		});
		expect(fila('PUSH_H').getAttribute('aria-label')).toBe(
			'Empujar hacia delante, en pausa por dolor: Flexión de rodillas'
		);
		expect(fila('PUSH_H').querySelector('svg')?.getAttribute('width')).toBe('1.25em');
		expect(fila('PUSH_V').querySelector('svg')?.getAttribute('width')).toBe('3rem');
	});
});

describe('Biblioteca: las frases de Kin al tocarlo', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('dice el nombre, el salto cien, la primera sesión y las variantes de cada movimiento', async () => {
		await guardarPerfil(perfilBase({
			nombre: 'Ana',
			variantes_actuales: { [PUSH_H]: RODILLAS },
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelectorAll('.reserva').length).toBeGreaterThan(10);
		});
		const kin = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
		expect(kin.getAttribute('aria-label')).toContain('Ana');
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');

		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe('Kin: Iba por el salto cien… bueno, me perdí. Empiezo otra vez.');
		expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(
			'Iba por el salto cien… bueno, me perdí. Empiezo otra vez. Kin salta la cuerda.',
		);
		vi.advanceTimersByTime(500);
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe('Kin: Todavía no hicimos ninguno, Ana. El primero va a ser flexión de rodillas.');
		vi.advanceTimersByTime(500);
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe(
			'Kin: Para empujar hacia delante vamos por flexión de rodillas. Después sigue flexión estándar.',
		);
		vi.advanceTimersByTime(500);
		let vioAbdomen = false;
		for (let i = 0; i < 8; i += 1) {
			kin.click();
			flushSync();
			const frase = kin.getAttribute('aria-label') ?? '';
			if (frase.includes('En abdomen vamos por ')) {
				vioAbdomen = true;
			}
			vi.advanceTimersByTime(500);
		}
		expect(vioAbdomen).toBe(true);
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toContain('Ana');
		expect(kin.getAttribute('aria-label')).toMatch(/^Kin: (¿Qué ejercicio quieres ver, Ana\?|Entra en el que quieras, Ana,)/);
	});

	it('sin perfil dice el salto cien y vuelve al saludo sin datos inventados', async () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelector('[aria-label^="Kin: "]')).not.toBeNull();
		});
		const kin = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
		const saludo = kin.getAttribute('aria-label') ?? '';
		expect(saludo).toMatch(/^Kin: (¿Qué ejercicio quieres ver\? Yo mientras sigo saltando la cuerda, que si no me atrofio\.|Entra en el que quieras, y te muestro cómo se hace\.)$/);
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe('Kin: Iba por el salto cien… bueno, me perdí. Empiezo otra vez.');
		vi.advanceTimersByTime(500);
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe(saludo);
	});

	it('el globo no aparece hasta que carga el perfil y entonces dice el nombre', async () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		expect(document.querySelector('[aria-label^="Kin: "]')).toBeNull();

		await guardarPerfil(perfilBase({ nombre: 'Ana' }));
		await vi.waitFor(() => {
			const kin = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]');
			expect(kin?.getAttribute('aria-label')).toContain('Ana');
		});
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');
	});
});
