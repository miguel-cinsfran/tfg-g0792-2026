// @vitest-environment jsdom
//
// Historial: la fecha se lee en palabras y cada línea de ejercicio nombra
// su unidad. Cubre las formas de serie que puede mostrar el historial.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaProgreso from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { EjercicioEjecutado, RegistroDolor, SesionCompletada } from '$lib/motor/schema';
import { inicioSemana } from '$lib/motor/racha';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as SesionCompletada[],
	dolor: [] as RegistroDolor[],
	gotoMock: vi.fn(),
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
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => Promise.resolve(estadoMock.dolor),
}));

function ejecutado(
	id: string,
	planificadas: number,
	completadas: number,
	reps: number[],
): EjercicioEjecutado {
	return {
		ejercicio_id: id,
		series_planificadas: planificadas,
		series_completadas: completadas,
		reps_planificadas: reps[0] ?? 0,
		reps_reales: reps,
		rir_declarado: reps.map(() => null),
		zonas_dolor_reportadas: [],
	};
}

function sesion(fecha: number, ejercicios: EjercicioEjecutado[]): SesionCompletada {
	return {
		id: `sesion-${fecha}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios,
		duracion_minutos: 31,
		cancelada_por_dolor: false,
	};
}

describe('Progreso - historial en palabras', () => {
	let instancia: ReturnType<typeof mount>;
	const FECHA = new Date(2026, 11, 15, 12).getTime();

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.dolor = [];
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function texto(): string {
		return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	async function montar(): Promise<void> {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain('Martes 15 de diciembre');
		});
	}

	it('cada línea nombra la unidad y la fecha se lee en palabras', async () => {
		estadoMock.historial = [sesion(FECHA, [
			ejecutado('ej-001-push-h-flexion-pared', 3, 3, [12, 12, 12]),
			ejecutado('ej-002-push-h-flexion-inclinada', 3, 3, [10, 10, 9]),
			ejecutado('ej-070-core-plancha', 3, 1, [30]),
			ejecutado('ej-071-core-plancha-rodillas', 3, 0, []),
		])];
		await montar();

		expect(texto()).toContain('Martes 15 de diciembre, Cuerpo completo, 31 minutos');
		expect(texto()).toContain('Flexión en pared: 3 series de 12 repeticiones');
		expect(texto()).toContain('Flexión inclinada en superficie firme: 10, 10 y 9 repeticiones');
		expect(texto()).toContain('Plancha abdominal: 30 segundos, 1 de 3 series');
		expect(texto()).toContain('Plancha de rodillas: 0 de 3 series');
		expect(texto()).not.toContain('15/12/2026');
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
			expect(texto()).toContain('No hay sesiones');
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
		expect(texto()).toContain('Mejor racha: 1 semana');
		expect(filaDeRacha()?.parentElement?.querySelector('svg')).not.toBeNull();
	});

	it('si nunca hubo racha dice lo mismo y no muestra la mejor', async () => {
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [sesion(new Date(2025, 11, 15, 12).getTime(), [])];
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Racha actual: ninguna');
		});
		expect(texto()).not.toContain('Mejor racha:');
	});

	it('con racha de 3 dice el número una sola vez dentro del rótulo', async () => {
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
		const fila = filaDeRacha();
		expect(fila?.textContent?.trim()).toBe('Racha actual: 3 semanas');
		expect(fila?.childNodes).toHaveLength(1);
		expect(fila?.querySelector('[aria-hidden="true"]')).toBeNull();
		expect((fila?.closest('.space-y-2')?.textContent ?? '').match(/3/g)).toHaveLength(1);
	});
});
