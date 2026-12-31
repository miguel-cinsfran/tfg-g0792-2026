// @vitest-environment jsdom
//
// Historial: cada sesión es una fila que abre su pantalla, y la fecha se
// lee en palabras. Cubre también la vuelta del foco cuando el historial
// llega después de montar.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaProgreso from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { sesionDelHistorial } from '$lib/../../tests/fixtures/sesion-del-historial';
import { leerOrigenDetalle, limpiarOrigenDetalle } from '$lib/a11y/origen-detalle.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { RegistroDolor, SesionCompletada } from '$lib/motor/schema';
import { inicioSemana } from '$lib/motor/racha';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as SesionCompletada[],
	historialPromise: null as Promise<SesionCompletada[]> | null,
	dolor: [] as RegistroDolor[],
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => estadoMock.historialPromise ?? Promise.resolve(estadoMock.historial),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => Promise.resolve(estadoMock.dolor),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: vi.fn(),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

function sesion(fecha: number, ejercicios: SesionCompletada['ejercicios']): SesionCompletada {
	return {
		id: `sesion-${fecha}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios,
		duracion_minutos: 31,
		cancelada_por_dolor: false,
	};
}

describe('Progreso - historial como filas', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		Element.prototype.scrollIntoView = () => {};
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.historialPromise = null;
		estadoMock.dolor = [];
		estadoMock.gotoMock.mockReset();
		limpiarOrigenDetalle('progreso');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function texto(): string {
		return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	function fila(id: string): HTMLElement | null {
		return document.getElementById(`fila-${id}`);
	}

	async function montar(): Promise<void> {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain('Jueves 18 de diciembre de 2025');
		});
	}

	it('cada sesión es una fila con botón que abre su pantalla, sin desplegables', async () => {
		estadoMock.historial = [sesionDelHistorial()];
		await montar();

		expect(document.body.querySelectorAll('details')).toHaveLength(0);
		const botones = [...document.body.querySelectorAll('ul.grupo-filas > li > button.fila-configuracion')];
		expect(botones).toHaveLength(1);
		expect(botones[0].getAttribute('aria-label')).toBe(
			'Jueves 18 de diciembre de 2025, tren inferior, 24 minutos',
		);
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
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(fila('sesion-origen'));
		});
		expect(leerOrigenDetalle('progreso')).toBeNull();
	});

	it('con sesiones, una tarjeta sin encabezado y la fecha con año pasado', async () => {
		estadoMock.historial = [sesion(new Date(2025, 11, 15, 12).getTime(), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain('Lunes 15 de diciembre de 2025');
		});
		const encabezados = [...document.body.querySelectorAll('h2')].map((h) => h.textContent?.trim());
		expect(encabezados).toEqual(['Historial de sesiones']);
		expect(texto()).toContain('Racha actual: ninguna');
		expect(texto()).toContain('Sesiones completadas: 1');
		expect(texto()).not.toContain('Mejor racha:');
	});

	it('sin sesiones ni dolor muestra solo la frase y el botón', async () => {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain('Aquí voy a anotar cada sesión que hagamos, Persona de prueba. Por ahora no hay ninguna.');
		});
		expect(texto()).toContain('Iniciar primera sesión');
		expect(document.body.querySelector('h2')).toBeNull();
	});

	it('un reporte de dolor se lee sin abrir nada', async () => {
		estadoMock.dolor = [{
			id: 'dolor-1',
			ejercicio_id: 'ej-001-push-h-flexion-pared',
			zonas: ['muñecas', 'hombros'],
			fecha: new Date(2026, 11, 3, 12).getTime(),
			estado: 'bloqueado',
		}];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain('Jueves 3 de diciembre');
		});
		expect(texto()).toContain(
			'Jueves 3 de diciembre, Flexión en pared: muñecas y hombros. En pausa.'
		);
		expect(texto()).not.toContain('Zonas:');
		expect(texto()).not.toContain('Estado:');
	});
});

describe('Progreso - el texto de la racha según el historial', () => {
	let instancia: ReturnType<typeof mount>;

	function texto(): string {
		return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	function filaDeRacha(): HTMLElement | undefined {
		return [...document.body.querySelectorAll('p')].find((p) =>
			(p.textContent ?? '').includes('Racha actual:'),
		);
	}

	function nodosDelLector(raiz: Element): string[] {
		const nodos: string[] = [];
		function visitar(nodo: Node): void {
			if (
				nodo.nodeType === Node.ELEMENT_NODE &&
				(nodo as Element).getAttribute('aria-hidden') === 'true'
			) return;
			if (nodo.nodeType === Node.TEXT_NODE) {
				const textoNodo = nodo.textContent ?? '';
				if (textoNodo.trim() !== '') nodos.push(textoNodo);
			}
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		visitar(raiz);
		return nodos;
	}

	function tarjetaDeDatos(): Element {
		const tarjeta = document.body.querySelector('.space-y-4 > div');
		if (!(tarjeta instanceof Element)) throw new Error('Falta la tarjeta de datos');
		return tarjeta;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.dolor = [];
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('sin racha pero con una mejor racha anterior informa la racha actual y la mejor', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 1 });
		const lunes = new Date(inicioSemana(Date.now()));
		lunes.setDate(lunes.getDate() - 14);
		estadoMock.historial = [sesion(lunes.getTime(), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Racha actual: ninguna');
		});
		expect(nodosDelLector(tarjetaDeDatos())).toEqual([
			'Racha actual: ninguna',
			'Sesiones completadas: 1',
			'Mejor racha: 1 semana',
		]);
		expect(filaDeRacha()?.querySelector('rect')?.getAttribute('fill')).toBe('none');
	});

	it('si nunca hubo racha dice lo mismo y no muestra la mejor', async () => {
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [sesion(new Date(2025, 11, 15, 12).getTime(), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Racha actual: ninguna');
		});
		expect(nodosDelLector(tarjetaDeDatos())).toEqual([
			'Racha actual: ninguna',
			'Sesiones completadas: 1',
		]);
	});

	it('con racha de 3 el lector oye cada dato una sola vez y el número una sola vez', async () => {
		estadoMock.perfil = perfilBase({ dias_semana: 3 });
		const lunes = new Date(inicioSemana(Date.now()));
		const fechas: number[] = [];
		for (let semana = 0; semana < 3; semana++) {
			for (let dia = 0; dia < 3; dia++) {
				const fecha = new Date(lunes);
				fecha.setDate(fecha.getDate() - semana * 7 + dia);
				fechas.push(fecha.getTime());
			}
		}
		estadoMock.historial = fechas.map((fecha) => sesion(fecha, []));
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Racha actual: 3 semanas');
		});
		expect(nodosDelLector(tarjetaDeDatos())).toEqual([
			'Racha actual: 3 semanas',
			'Sesiones completadas: 9',
		]);
		expect(filaDeRacha()?.querySelector('rect')?.getAttribute('fill')).toBe('var(--color-logro)');
		expect(tarjetaDeDatos().querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
	});
});

describe('Progreso: Kin y su pila después del título', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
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
	});

	function kin(): HTMLButtonElement {
		return document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
	}

	it('sin sesiones: el botón de Kin va tras el título y antes del botón de la primera sesión', async () => {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(kin()).not.toBeNull();
		});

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
			'Estoy buscando baldosas. Voy a poner una por cada semana que completemos.',
			'¿Hacemos la primera sesión, Ana? El botón está justo después de mí.',
			'Aquí voy a anotar cada sesión que hagamos, Ana. Por ahora no hay ninguna.',
		];
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin busca en el suelo.' : ''}`);
		}
	});

	it('con racha de 3 sube a tres baldosas y dice las frases en orden', async () => {
		estadoMock.perfil = perfilBase({ nombre: 'Ana', dias_semana: 3 });
		const lunes = new Date(inicioSemana(Date.now()));
		const fechas: number[] = [];
		for (let semana = 0; semana < 3; semana += 1) {
			for (let dia = 0; dia < 3; dia += 1) {
				const fecha = new Date(lunes);
				fecha.setDate(fecha.getDate() - semana * 7 + dia);
				fechas.push(fecha.getTime());
			}
		}
		estadoMock.historial = fechas.map((fecha) => sesion(fecha, []));
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(kin().getAttribute('aria-label')).toContain('3 semanas seguidas');
		});
		expect(document.querySelectorAll('rect.baldosa')).toHaveLength(3);

		const frases = [
			'¡Hey, Ana! ¿Sabías que llevamos 4 horas y 39 minutos entre todas las sesiones?',
			'Si una semana no llegamos a 3 sesiones, me voy a tener que bajar y empezar otra vez.',
			'Este es nuestro récord, Ana. ¿Lo pasamos la semana que viene?',
			'¡Ya van 3 semanas seguidas, Ana! Tengo una baldosa por cada una.',
		];
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin escucha a lo lejos.' : ''}`);
		}
	});
});
