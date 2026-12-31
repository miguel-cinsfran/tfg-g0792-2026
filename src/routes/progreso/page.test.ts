// @vitest-environment jsdom
//
// Historial: cada sesión es una fila que abre su pantalla, y la fecha se
// lee en palabras. Cubre también la vuelta del foco cuando el historial
// llega después de montar, y el orden de las tres preguntas de la pantalla.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaProgreso from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { sesionDelHistorial } from '$lib/../../tests/fixtures/sesion-del-historial';
import { leerOrigenDetalle, limpiarOrigenDetalle, registrarOrigenDetalle } from '$lib/a11y/origen-detalle.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { RegistroDolor, SesionCompletada } from '$lib/motor/schema';
import { inicioSemana } from '$lib/motor/racha';
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as SesionCompletada[],
	historialPromise: null as Promise<SesionCompletada[]> | null,
	dolor: [] as RegistroDolor[],
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
vi.mock('$lib/db/sesiones', () => ({ obtenerHistorial: () => estadoMock.historialPromise ?? Promise.resolve(estadoMock.historial) }));
vi.mock('$lib/db/dolor', () => ({ obtenerHistorialDolor: () => Promise.resolve(estadoMock.dolor) }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: vi.fn(),
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
}));

function sesion(fecha: number, ejercicios: SesionCompletada['ejercicios']): SesionCompletada {
	return { id: `sesion-${fecha}`, fecha, tipo: 'FULL_BODY', ejercicios, duracion_minutos: 31, cancelada_por_dolor: false };
}

function texto(): string {
	return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function fila(id: string): HTMLElement | null {
	return document.getElementById(`fila-${id}`);
}

function nodosDelLector(raiz: Element): string[] {
	const nodos: string[] = [];
	(function visitar(nodo: Node): void {
		if (nodo.nodeType === Node.ELEMENT_NODE && (nodo as Element).getAttribute('aria-hidden') === 'true') return;
		if (nodo.nodeType === Node.TEXT_NODE && (nodo.textContent ?? '').trim() !== '') nodos.push(nodo.textContent!);
		for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
	})(raiz);
	return nodos;
}

function tarjeta(titulo: string): Element {
	const h2 = [...document.body.querySelectorAll('h2')].find((h) => h.textContent?.trim() === titulo);
	if (!h2?.parentElement) throw new Error(`Falta la tarjeta ${titulo}`);
	return h2.parentElement;
}

function encabezados(): string[] {
	return [...document.body.querySelectorAll('h1, h2, h3')].map((h) => h.textContent?.trim() ?? '');
}

function preparar(): void {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(2026, 11, 25, 12, 0, 0));
	document.body.innerHTML = '';
	Element.prototype.scrollIntoView = () => {};
	popularCatalogo(catalogoRaw);
	estadoMock.historial = [];
	estadoMock.historialPromise = null;
	estadoMock.dolor = [];
	limpiarOrigenDetalle('progreso');
}

describe('Progreso - historial como filas', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		preparar();
		estadoMock.perfil = perfilBase();
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => { if (instancia) unmount(instancia); vi.useRealTimers(); });

	async function montar(): Promise<void> {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(texto()).toContain('Jueves 18 de diciembre de 2025'));
	}

	it('cada sesión es una fila con botón que abre su pantalla, sin desplegables', async () => {
		estadoMock.historial = [sesionDelHistorial()];
		await montar();
		expect(document.body.querySelectorAll('details')).toHaveLength(0);
		const botones = [...document.body.querySelectorAll('ul.grupo-filas > li > button.fila-configuracion')];
		expect(botones).toHaveLength(1);
		expect(botones[0].getAttribute('aria-label')).toBe('Jueves 18 de diciembre de 2025, tren inferior, 24 minutos');
		const lineas = botones[0].querySelectorAll('span.block');
		expect(lineas[0]?.className).toContain('font-semibold');
		expect(lineas[0]?.className).toContain('tabular-nums');
		expect(botones[0].querySelectorAll('svg')).toHaveLength(1);
		expect(texto()).toContain('Tren inferior, 24 minutos');
		expect(texto()).not.toContain('Flexión en pared: 3 series');
		fila('sesion-historial-001')?.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/progreso/[id]');
		expect(leerOrigenDetalle('progreso')).toBe('sesion-historial-001');
	});

	it('al volver con el historial entregado después, el foco va a la fila de origen', async () => {
		let entregar!: (s: SesionCompletada[]) => void;
		estadoMock.historialPromise = new Promise((r) => { entregar = r; });
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		entregar([sesionDelHistorial({ id: 'sesion-origen' })]);
		await vi.waitFor(() => expect(fila('sesion-origen')).not.toBeNull());
		fila('sesion-origen')?.click();
		unmount(instancia);
		document.body.innerHTML = '';
		estadoMock.historialPromise = new Promise((r) => { entregar = r; });
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		const titulo = document.body.querySelector('h1');
		expect(titulo).not.toBeNull();
		expect(document.activeElement).not.toBe(titulo);
		expect(leerOrigenDetalle('progreso')).toBe('sesion-origen');
		entregar([
			sesionDelHistorial({ id: 'sesion-origen' }),
			sesionDelHistorial({ id: 'sesion-otra', fecha: new Date(2025, 11, 19, 12).getTime() }),
		]);
		await vi.waitFor(() => expect(document.activeElement).toBe(fila('sesion-origen')));
		expect(leerOrigenDetalle('progreso')).toBeNull();
	});

	it('con sesiones, los tres bloques van en orden y la fecha con año pasado', async () => {
		estadoMock.historial = [sesion(new Date(2025, 11, 15, 12).getTime(), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(texto()).toContain('Lunes 15 de diciembre de 2025'));
		expect([...document.body.querySelectorAll('h2')].map((h) => h.textContent?.trim()))
			.toEqual(['Esta semana', 'Racha', 'Historial de sesiones']);
		expect(nodosDelLector(tarjeta(M.progreso.semanaTitulo))).toContain('Días entrenados: 0 de 3.');
		expect(texto()).toContain('Faltan 3 días para completar la semana.');
		expect(texto()).toContain('0 semanas');
		expect(texto()).toContain('Sesiones completadas: 1');
		expect(texto()).not.toContain('Mejor racha:');
		expect(texto()).not.toContain('Racha actual:');
	});
	it('sin sesiones ni dolor muestra solo la frase y el botón', async () => {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(texto()).toContain('Este es nuestro primer escalón, Persona de prueba. Se construye con los días que entrenemos.'));
		expect(texto()).toContain('Iniciar primera sesión');
		expect(document.body.querySelector('h2')).toBeNull();
	});
	it('un reporte de dolor se lee sin abrir nada', async () => {
		estadoMock.dolor = [{ id: 'dolor-1', ejercicio_id: 'ej-001-push-h-flexion-pared', zonas: ['muñecas', 'hombros'], fecha: new Date(2026, 11, 3, 12).getTime(), estado: 'bloqueado' }];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(texto()).toContain('Jueves 3 de diciembre'));
		expect(texto()).toContain('Jueves 3 de diciembre, Flexión en pared: muñecas y hombros. En pausa.');
		expect(texto()).not.toContain('Zonas:');
		expect(texto()).not.toContain('Estado:');
	});
});

describe('Progreso - la semana en curso, la racha y el historial', () => {
	let instancia: ReturnType<typeof mount>;
	const MARTES_22 = new Date(2026, 11, 22, 9, 0).getTime();
	const MARTES_22_NOCHE = new Date(2026, 11, 22, 21, 45).getTime();
	const DOMINGO_27 = new Date(2026, 11, 27, 10, 0).getTime();
	const LUNES_21 = new Date(2026, 11, 21).getTime();

	beforeEach(() => { preparar(); estadoMock.perfil = perfilBase({ dias_semana: 2, nombre: 'Ana' }); });

	afterEach(() => { if (instancia) unmount(instancia); vi.useRealTimers(); });

	async function montar(): Promise<void> {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(tarjeta(M.progreso.semanaTitulo)).toBeDefined());
	}

	it('dos sesiones el martes con meta 2: un día hecho, falta uno, día repetido y hora en las filas', async () => {
		estadoMock.historial = [sesion(MARTES_22, []), sesion(MARTES_22_NOCHE, [])];
		await montar();

		expect(nodosDelLector(tarjeta(M.progreso.semanaTitulo))).toEqual([
			'Esta semana', 'Días entrenados: 1 de 2.', 'Falta 1 día para completar la semana.',
			'Dos sesiones en el mismo día cuentan como un solo día.',
		]);
		const marcas = [...tarjeta(M.progreso.semanaTitulo).querySelectorAll<HTMLElement>('div[aria-hidden="true"] > span')];
		expect(marcas).toHaveLength(2);
		expect(marcas.map((m) => m.className.includes('bg-logro'))).toEqual([true, false]);
		expect(tarjeta(M.progreso.semanaTitulo).querySelector('svg')).toBeNull();
		const filas = [...document.body.querySelectorAll('ul.grupo-filas > li > button.fila-configuracion')];
		expect(filas.map((f) => f.querySelector('span.block')?.textContent?.trim()))
			.toEqual(['Martes 22 de diciembre, 09:00', 'Martes 22 de diciembre, 21:45']);
		expect(filas[1]?.getAttribute('aria-label')).toContain('Martes 22 de diciembre, 21:45,');
		expect(encabezados()).toEqual([
			'Progreso', 'Esta semana', 'Racha', 'Historial de sesiones', 'Esta semana, 1 de 2 días',
		]);
	});

	function cifrasDeLaSemana(): string[] {
		const p = tarjeta(M.progreso.semanaTitulo).querySelector<HTMLElement>('p[aria-hidden="true"]');
		return [...(p?.querySelectorAll('span') ?? [])].map((s) => s.textContent?.trim() ?? '');
	}

	it('con 1 de 3 muestra la cifra grande y la frase del lector una sola vez', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 3 });
		estadoMock.historial = [sesion(MARTES_22, [])];
		await montar();
		const frase = M.progreso.diasEntrenados(1, 3);
		const delLector = nodosDelLector(tarjeta(M.progreso.semanaTitulo)).map((n) => n.trim());
		expect(delLector.filter((n) => n === frase)).toHaveLength(1);
		expect(tarjeta(M.progreso.semanaTitulo).querySelector('p[aria-hidden="true"]')?.textContent).not.toContain(frase);
		expect(cifrasDeLaSemana()).toEqual(['1', 'de 3 días']);
	});

	it('con 0 de 1 muestra la cifra grande y dice de 1 día', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 1 });
		estadoMock.historial = [sesion(new Date(2026, 11, 15, 12).getTime(), [])];
		await montar();
		const frase = M.progreso.diasEntrenados(0, 1);
		const delLector = nodosDelLector(tarjeta(M.progreso.semanaTitulo)).map((n) => n.trim());
		expect(delLector.filter((n) => n === frase)).toHaveLength(1);
		expect(cifrasDeLaSemana()).toEqual(['0', 'de 1 día']);
	});

	it('con la meta justa sigue diciendo de cuántos días', () => {
		expect(M.progreso.diasDeMeta(3, 3)).toBe('de 3 días');
	});

	it('con 4 días y meta 3 la cifra va seguida de días sin de', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 3 });
		const lunes = new Date(2026, 11, 21, 12);
		estadoMock.historial = [0, 1, 2, 3].map((n) => {
			const fecha = new Date(lunes);
			fecha.setDate(fecha.getDate() + n);
			return sesion(fecha.getTime(), []);
		});
		await montar();
		const frase = M.progreso.diasEntrenados(4, 3);
		const delLector = nodosDelLector(tarjeta(M.progreso.semanaTitulo)).map((n) => n.trim());
		expect(delLector.filter((n) => n === frase)).toHaveLength(1);
		expect(cifrasDeLaSemana()).toEqual(['4', 'días']);
	});

	it('con meta 5 ya no alcanza; completa y domingo con meta 3 y 2', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 5 });
		estadoMock.historial = [sesion(MARTES_22, []), sesion(MARTES_22_NOCHE, [])];
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.semanaTitulo))).toEqual([
			'Esta semana', 'Días entrenados: 1 de 5.', 'Esta semana ya no se completa. El lunes empieza otra.',
			'Dos sesiones en el mismo día cuentan como un solo día.',
		]);
		unmount(instancia);
		estadoMock.perfil = perfilBase({ dias_semana: 1 });
		estadoMock.historial = [sesion(MARTES_22, []), sesion(MARTES_22_NOCHE, []), sesion(new Date(2026, 11, 24, 10).getTime(), [])];
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.semanaTitulo)))
			.toEqual(['Esta semana', 'Días entrenados: 2.', 'Semana completa.']);
		expect(encabezados()).toContain('Esta semana, completa');
		unmount(instancia);
		estadoMock.perfil = perfilBase({ dias_semana: 3 });
		estadoMock.historial = [sesion(MARTES_22, []), sesion(DOMINGO_27, [])];
		vi.setSystemTime(new Date(2026, 11, 27, 12, 0, 0));
		await montar();
		expect(texto()).toContain('Esta semana ya no se completa. El lunes empieza otra.');
		unmount(instancia);
		estadoMock.perfil = perfilBase({ dias_semana: 2 });
		await montar();
		expect(texto()).toContain('Semana completa.');
	});

	it('con racha en 0 el lector oye la explicación, y la mejor solo si supera a la actual', async () => {
		estadoMock.historial = [sesion(new Date(2025, 11, 15, 12).getTime(), [])];
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.rachaTitulo)))
			.toEqual(['Racha', '0 semanas', M.progreso.rachaExplicacion(2)]);
		expect(tarjeta(M.progreso.rachaTitulo).querySelectorAll('svg')).toHaveLength(0);
		expect(texto()).not.toContain('Mejor racha:');
		unmount(instancia);
		estadoMock.perfil = perfilBase({ dias_semana: 1 });
		const haceDosSemanas = new Date(LUNES_21);
		haceDosSemanas.setDate(haceDosSemanas.getDate() - 14);
		estadoMock.historial = [sesion(haceDosSemanas.getTime(), [])];
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.rachaTitulo)))
			.toEqual(['Racha', '0 semanas', M.progreso.rachaExplicacion(1), 'Mejor racha: 1 semana']);
	});

	it('con racha de 1 y de 3 la cantidad entera va en una parada y la partida queda oculta', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 2 });
		const lunes = new Date(LUNES_21);
		const semanasCompletas = (n: number) => Array.from({ length: n * 2 }, (_, i) => {
			const fecha = new Date(lunes);
			fecha.setDate(fecha.getDate() - Math.floor(i / 2) * 7 + i % 2);
			return sesion(fecha.getTime(), []);
		});
		estadoMock.historial = semanasCompletas(1);
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.rachaTitulo)))
			.toEqual(['Racha', '1 semana', M.progreso.rachaExplicacion(2)]);
		unmount(instancia);
		estadoMock.historial = semanasCompletas(3);
		await montar();
		expect(nodosDelLector(tarjeta(M.progreso.rachaTitulo)))
			.toEqual(['Racha', '3 semanas seguidas', M.progreso.rachaExplicacion(2)]);
		const visible = tarjeta(M.progreso.rachaTitulo).querySelector('[aria-hidden="true"]');
		expect(visible?.textContent?.replace(/\s+/g, ' ').trim()).toBe('3 semanas seguidas');
		expect(visible?.querySelector('.text-\\[2\\.75rem\\]')?.textContent?.trim()).toBe('3');
	});

	it('el historial agrupa por semana, la más reciente primero, y el total va dentro', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 2 });
		const fecha = (base: Date, delta: number): number =>
			new Date(new Date(base).setDate(base.getDate() + delta)).getTime();
		const haceDos = new Date(LUNES_21); haceDos.setDate(haceDos.getDate() - 14);
		const pasada = new Date(LUNES_21); pasada.setDate(pasada.getDate() - 7);
		estadoMock.historial = [
			sesion(fecha(haceDos, 1), []), sesion(fecha(haceDos, 3), []),
			sesion(MARTES_22, []), sesion(fecha(pasada, 2), []),
		];
		await montar();
		expect(encabezados()).toEqual([
			'Progreso', 'Esta semana', 'Racha', 'Historial de sesiones', 'Esta semana, 1 de 2 días',
			'Semana pasada, 1 de 2 días', 'Semana del 7 de diciembre, completa',
		]);
		const historial = [...document.body.querySelectorAll('h2')]
			.find((h) => h.textContent?.trim() === 'Historial de sesiones')!.parentElement!;
		expect(nodosDelLector(historial).filter((n) => n.includes('Sesiones completadas:')))
			.toEqual(['Sesiones completadas: 4']);
		expect(nodosDelLector(tarjeta(M.progreso.rachaTitulo))).not.toContain('Sesiones completadas: 4');
	});

	function unaPorSemana(cuantas: number): SesionCompletada[] {
		return Array.from({ length: cuantas }, (_, i) => {
			const fecha = new Date(MARTES_22); fecha.setDate(fecha.getDate() - 7 * i);
			return { ...sesion(fecha.getTime(), []), id: `s${i}` };
		});
	}
	const semanasALaVista = (): number => document.body.querySelectorAll('h3').length;
	const botonAnteriores = (): HTMLButtonElement | undefined => [...document.body.querySelectorAll('button')]
		.find((b) => b.textContent?.trim() === 'Ver semanas anteriores');

	it('un historial largo se abre de a ocho semanas y el foco va a la primera nueva', async () => {
		estadoMock.historial = unaPorSemana(18);
		await montar();
		expect(semanasALaVista()).toBe(8);
		expect(texto()).toContain('Sesiones completadas: 18');
		botonAnteriores()!.click();
		await vi.waitFor(() => expect(semanasALaVista()).toBe(16));
		await vi.waitFor(() => expect(document.activeElement).toBe(document.body.querySelectorAll('h3')[8]));
		botonAnteriores()!.click();
		await vi.waitFor(() => expect(semanasALaVista()).toBe(18));
		await vi.waitFor(() => expect(document.activeElement).toBe(document.body.querySelectorAll('h3')[16]));
		expect(botonAnteriores()).toBeUndefined();
	});

	it('con ocho semanas justas no hay botón', async () => {
		estadoMock.historial = unaPorSemana(8);
		await montar();
		expect(semanasALaVista()).toBe(8);
		expect(botonAnteriores()).toBeUndefined();
	});

	it('al volver de una sesión vieja la lista se abre hasta ella', async () => {
		estadoMock.historial = unaPorSemana(18);
		registrarOrigenDetalle('s12', 'progreso');
		await montar();
		await vi.waitFor(() => expect(document.activeElement).toBe(fila('s12')));
		expect(semanasALaVista()).toBe(13);
		expect(botonAnteriores()).toBeDefined();
	});

	it('al volver de una sesión reciente siguen las ocho semanas', async () => {
		estadoMock.historial = unaPorSemana(18);
		registrarOrigenDetalle('s2', 'progreso');
		await montar();
		await vi.waitFor(() => expect(document.activeElement).toBe(fila('s2')));
		expect(semanasALaVista()).toBe(8);
	});
});

describe('Progreso: Kin y su pila después del título', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.historialPromise = null;
		estadoMock.dolor = [];
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	function kin(): HTMLButtonElement {
		return document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
	}
	it('sin sesiones: el botón de Kin va tras el título y antes del botón de la primera sesión', async () => {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(kin()).not.toBeNull());
		const paradas = [...document.body.querySelectorAll('h1, button')];
		expect(paradas[0]?.tagName).toBe('H1');
		expect(paradas[1]).toBe(kin());
		expect(paradas[2]?.textContent?.trim()).toBe('Iniciar primera sesión');
		expect(document.querySelectorAll('[aria-label^="Kin: "]')).toHaveLength(1);
		expect(document.querySelector('.tarima')).not.toBeNull();
	});
	it('sin sesiones dice el nombre y las tres frases en orden y vuelve a la primera', async () => {
		estadoMock.perfil = perfilBase({ nombre: 'Ana' });
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(kin()).not.toBeNull());
		expect(kin().getAttribute('aria-label')).toContain('Ana');
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');
		const frases = [
			'Lleva 3 bloques, uno por cada día de tu plan. Todavía no pusimos ninguno.',
			'¿Hacemos la primera sesión, Ana? El botón está justo después de mí.',
			'Este es nuestro primer escalón, Ana. Se construye con los días que entrenemos.',
		];
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin cuenta los días de la semana con los dedos.' : ''}`);
			vi.advanceTimersByTime(500);
		}
	});
	it('con racha de 3 sube a tres escalones y dice las frases en orden', async () => {
		estadoMock.perfil = perfilBase({ nombre: 'Ana', dias_semana: 3 });
		const lunes = new Date(inicioSemana(Date.now()));
		const fechas = Array.from({ length: 9 }, (_, i) => {
			const fecha = new Date(lunes);
			return fecha.setDate(fecha.getDate() - Math.floor(i / 3) * 7 + i % 3);
		});
		estadoMock.historial = fechas.map((fecha) => sesion(fecha, []));
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(kin().getAttribute('aria-label')).toContain('3 semanas seguidas'));
		expect(document.querySelectorAll('g.escalon')).toHaveLength(3);
		const frases = [
			'¡Hey, Ana! ¿Sabías que llevamos 4 horas y 39 minutos entre todas las sesiones?',
			'Si una semana no llegamos a 3 días, me voy a tener que bajar y empezar otra vez.',
			'Este es nuestro récord, Ana. ¿Lo pasamos la semana que viene?',
			'¡Ya van 3 semanas seguidas, Ana! Tengo un escalón por cada una.',
		];
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin se lleva una mano a la oreja y escucha a lo lejos.' : ''}`);
			vi.advanceTimersByTime(500);
		}
	});

	it('una semana en curso dibuja el escalón con los días del historial, y una completa no', async () => {
		estadoMock.perfil = perfilBase({ nombre: 'Ana', dias_semana: 3 });
		const lunes = new Date(inicioSemana(Date.now()));
		const dia = (n: number): number => {
			const fecha = new Date(lunes);
			fecha.setDate(fecha.getDate() + n);
			return fecha.getTime();
		};
		estadoMock.historial = [sesion(dia(1), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(kin()).not.toBeNull());
		expect(document.querySelectorAll('path.faltan')).toHaveLength(1);
		expect(document.querySelectorAll('g.bloque')).toHaveLength(1);
		expect(document.querySelectorAll('rect.franja')).toHaveLength(1);
		unmount(instancia);
		estadoMock.historial = [0, 1, 2].map((n) => sesion(dia(n), []));
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(kin().getAttribute('aria-label')).toContain('Primera semana completa'));
		expect(document.querySelectorAll('path.faltan')).toHaveLength(0);
		expect(document.querySelectorAll('g.bloque')).toHaveLength(0);
	});
});
