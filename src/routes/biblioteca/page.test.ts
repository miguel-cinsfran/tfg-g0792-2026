// @vitest-environment jsdom
//
// Lista de la biblioteca: cada fila lleva un id estable `ej-{id}` para
// poder localizar el origen al volver del detalle; al tocar una fila se
// registra el origen (origen-detalle) y al montar con origen registrado
// el foco y el scroll vuelven al botón del ejercicio de origen.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaBiblioteca from './+page.svelte';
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
	gotoMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

const ejercicioCatalogo = (catalogoRaw as { ejercicios: { id: string }[] }).ejercicios;
const primerEjercicio = ejercicioCatalogo[0];

describe('Pagina de la biblioteca', () => {
	let instancia: ReturnType<typeof mount>;
	// jsdom no trae scrollIntoView ni hace layout: se reemplaza por un
	// noop que registra las llamadas (el spy de vitest sobre un metodo
	// reasignado en beforeEach filtraba llamadas entre tests).
	let scrollCalls: unknown[][];

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		limpiarOrigenDetalle();
		scrollCalls = [];
		Element.prototype.scrollIntoView = (opciones?: unknown) => {
			scrollCalls.push([opciones]);
		};
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('la figura no sobresale de una columna de a lo sumo 3 rem y el nombre no se parte con guion', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const boton = document.getElementById(`ej-${primerEjercicio.id}`) as HTMLElement;
		const figura = boton.firstElementChild as HTMLElement;
		expect(figura.className).toMatch(/w-\[18%\]/);
		expect(figura.className).toMatch(/max-w-\[3rem\]/);
		expect(figura.className).not.toMatch(/max-w-\[18%\]/);
		const dibujo = boton.querySelector('svg') as SVGElement;
		expect(dibujo.getAttribute('class')).toMatch(/max-w-full/);
		expect(dibujo.getAttribute('class')).toMatch(/h-auto/);
		for (const fila of document.body.querySelectorAll<HTMLElement>('button[id^="ej-"]')) {
			const nombre = fila.querySelector('span.block') as HTMLElement;
			expect(nombre.className).not.toMatch(/hyphens-auto/);
			expect(nombre.className).toMatch(/break-words/);
			expect(nombre.className).not.toMatch(/overflow-wrap:anywhere/);
		}
	});

	it('cada boton de ejercicio lleva id="ej-{id}" estable y unico', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const botones = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button[id^="ej-"]'));
		expect(botones.length).toBe(ejercicioCatalogo.length);

		const ids = botones.map((b) => b.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const ej of ejercicioCatalogo) {
			const boton = document.getElementById(`ej-${ej.id}`);
			expect(boton, `boton para ${ej.id}`).not.toBeNull();
			expect(boton?.tagName).toBe('BUTTON');
		}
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
		expect(paradas[2]).toBe(document.getElementById(`ej-${primerEjercicio.id}`));
	});

	it('clic en una fila registra el origen y navega al detalle', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const boton = document.getElementById(`ej-${primerEjercicio.id}`) as HTMLButtonElement;
		boton.click();
		flushSync();

		expect(leerOrigenDetalle()).toBe(primerEjercicio.id);
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca/[id]');
	});

	it('remonte con origen: foco y scroll en el boton de origen, origen consumido', () => {
		registrarOrigenDetalle(primerEjercicio.id);
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const boton = document.getElementById(`ej-${primerEjercicio.id}`);
		expect(document.activeElement).toBe(boton);
		expect(scrollCalls).toEqual([[{ block: 'center' }]]);
		expect(leerOrigenDetalle()).toBeNull();
	});

	it('sin origen: foco en el h1 de la lista', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
	});

	it('origen sin elemento en el DOM: foco en el h1, sin excepcion', () => {
		registrarOrigenDetalle('ej-inexistente');
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(scrollCalls).toEqual([]);
	});
});

describe('Biblioteca - fuera del plan', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	function botonesCon(texto: string): HTMLButtonElement[] {
		return Array.from(document.body.querySelectorAll('button')).filter((b) =>
			b.textContent?.includes(texto)
		) as HTMLButtonElement[];
	}

	it('sin anclaje: los seis de tirar muestran necesita barra o anclaje', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: false }));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(botonesCon('Fuera de tu plan: requiere barra o anclaje').length).toBe(6);
		});
	});

	it('con anclaje y munecas: ninguno por anclaje y al menos uno por dolor', async () => {
		await guardarPerfil(perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: ['muñecas'] }));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(botonesCon('Fuera de tu plan: involucra muñecas').length).toBeGreaterThan(0);
		});
		expect(botonesCon('Fuera de tu plan: requiere barra o anclaje')).toHaveLength(0);
	});
});

describe('Biblioteca: segunda línea de la fila', () => {
	let instancia: ReturnType<typeof mount>;

	function normalizar(texto: string | null | undefined): string {
		return (texto ?? '').replace(/\s+/g, ' ').trim();
	}

	function segundaLinea(ejercicioId: string): string {
		const boton = document.getElementById(`ej-${ejercicioId}`);
		expect(boton, `botón para ${ejercicioId} presente`).not.toBeNull();
		const lineas = boton?.querySelectorAll('span.block');
		expect(lineas?.length, 'nombre y segunda línea presentes').toBeGreaterThanOrEqual(2);
		return normalizar(lineas?.[1]?.textContent);
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('compara la segunda línea entera con bloqueo y sin bloqueo', async () => {
		// Perfil sin filtros: la segunda línea sale del nivel.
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
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const segundoId = (ejercicioCatalogo[1] as { id: string }).id;
		await vi.waitFor(() => {
			expect(segundaLinea(primerEjercicio.id)).toContain('En pausa por dolor');
		});
		expect(segundaLinea(primerEjercicio.id)).toBe('En pausa por dolor, nivel principiante');
		expect(segundaLinea(segundoId)).toBe('Superada, nivel principiante');
		const boton = document.getElementById(`ej-${primerEjercicio.id}`);
		expect(boton?.getAttribute('aria-label')).toBe(
			'Flexión en pared, en pausa por dolor, nivel principiante'
		);
	});

	it('el nombre accesible de la fila lleva el nivel y no hay línea de cantidad', () => {
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const boton = document.getElementById(`ej-${primerEjercicio.id}`);
		expect(boton?.getAttribute('aria-label')).toBe('Flexión en pared, nivel principiante');
		const conteos = [...document.body.querySelectorAll('p')].filter((p) =>
			/^\d+ ejercicios$/.test(p.textContent?.trim() ?? '')
		);
		expect(conteos).toEqual([]);
	});

	it('cada fila sale de FilaEnlace con figura, título seminegrita y estado con color', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe('Variante actual, nivel principiante');
		});
		const fila = document.getElementById('ej-ej-003-push-h-flexion-rodillas');
		expect(fila?.className).toContain('fila-configuracion');
		expect(fila?.closest('ul')?.className).toContain('grupo-filas');
		expect(fila?.firstElementChild?.className).toContain('w-[18%]');
		const titulo = fila?.querySelector('span.block');
		expect(titulo?.className).toContain('font-semibold');
		expect(titulo?.className).toContain('break-words');
		const detalle = fila?.querySelectorAll('span.block')[1];
		expect(detalle?.querySelector('.font-bold.text-accion')?.textContent?.trim()).toBe('Variante actual');
		expect(fila?.querySelectorAll('svg')).toHaveLength(2);
	});
});

describe('Biblioteca: figura propia en cada fila', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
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
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const dibujos = ejercicioCatalogo.map((ej) => {
			const svg = document.getElementById(`ej-${ej.id}`)?.querySelector('svg');
			expect(svg?.getAttribute('aria-hidden'), `figura para ${ej.id}`).toBe('true');
			return svg?.outerHTML;
		});
		expect(new Set(dibujos).size).toBe(ejercicioCatalogo.length);

		const bloqueado = document.getElementById(`ej-${primerEjercicio.id}`);
		await vi.waitFor(() => {
			expect(bloqueado?.textContent).toContain('En pausa por dolor');
		});
		const otro = document.getElementById(`ej-${(ejercicioCatalogo[1] as { id: string }).id}`);
		expect(bloqueado?.querySelector('svg')?.outerHTML).not.toBe(
			otro?.querySelector('svg')?.outerHTML,
		);
		expect(bloqueado?.getAttribute('aria-label')).toBe(
			'Flexión en pared, en pausa por dolor, nivel principiante',
		);
	});
});

describe('Biblioteca: relación del ejercicio con la persona', () => {
	let instancia: ReturnType<typeof mount>;

	function fila(id: string): HTMLButtonElement {
		const boton = document.getElementById(`ej-${id}`);
		expect(boton, `fila para ${id}`).not.toBeNull();
		return boton as HTMLButtonElement;
	}

	function segundaLinea(id: string): string {
		return (fila(id).querySelectorAll('span.block')[1]?.textContent ?? '')
			.replace(/\s+/g, ' ')
			.trim();
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('con la de rodillas como actual: superada, superada, actual y siguiente', async () => {
		await guardarPerfil(
			perfilBase({
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
			}),
		);
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-001-push-h-flexion-pared')).toBe('Superada, nivel principiante');
		});
		expect(segundaLinea('ej-002-push-h-flexion-inclinada')).toBe('Superada, nivel principiante');
		expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe('Variante actual, nivel principiante');
		expect(segundaLinea('ej-004-push-h-flexion-estandar')).toBe('Siguiente variante, nivel intermedio');

		const casos = [
			['ej-001-push-h-flexion-pared', 'Flexión en pared', 'superada, nivel principiante'],
			['ej-002-push-h-flexion-inclinada', 'Flexión inclinada en superficie firme', 'superada, nivel principiante'],
			['ej-003-push-h-flexion-rodillas', 'Flexión de rodillas', 'variante actual, nivel principiante'],
			['ej-004-push-h-flexion-estandar', 'Flexión estándar', 'siguiente variante, nivel intermedio'],
		];
		for (const [id, nombre, visible] of casos) {
			expect(fila(id).getAttribute('aria-label')).toBe(`${nombre}, ${visible}`);
		}
	});

	it('más adelante y extremo de la cadena dicen la relación con la actual', async () => {
		await guardarPerfil(
			perfilBase({
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-001-push-h-flexion-pared' },
			}),
		);
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(segundaLinea('ej-003-push-h-flexion-rodillas')).toBe(
				'Más adelante, nivel principiante',
			);
		});
		expect(segundaLinea('ej-004-push-h-flexion-estandar')).toBe('Más adelante, nivel intermedio');
		expect(fila('ej-003-push-h-flexion-rodillas').getAttribute('aria-label')).toBe(
			'Flexión de rodillas, más adelante, nivel principiante',
		);
	});
});

describe('Biblioteca: las frases de Kin al tocarlo', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('dice el nombre, el salto cien, la primera sesión y las variantes de cada movimiento', async () => {
		await guardarPerfil(perfilBase({
			nombre: 'Ana',
			variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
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
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe('Kin: Todavía no hicimos ninguno, Ana. El primero va a ser flexión de rodillas.');
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe(
			'Kin: Para empujar hacia delante vamos por flexión de rodillas. Después sigue flexión estándar.',
		);
		let vioAbdomen = false;
		for (let i = 0; i < 8; i += 1) {
			kin.click();
			flushSync();
			const frase = kin.getAttribute('aria-label') ?? '';
			if (frase.includes('En abdomen vamos por ')) {
				vioAbdomen = true;
			}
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
