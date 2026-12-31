// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import type { SesionEnCurso } from '$lib/motor/schema';
import { avisoDelDescanso, type DatosSiguiente } from '$lib/sesion/anuncios-de-serie';
import { M } from '$lib/mensajes/ui';

const SIGUIENTE: DatosSiguiente = {
	nombre: 'Sentadilla',
	serie: 1,
	total: 3,
	cantidad: 10,
	unidad: 'repeticiones',
};

const señales = vi.hoisted(() => ({
	sonar: vi.fn(),
	precargar: vi.fn(),
	tomarSerieCerrada: vi.fn(() => false),
	leerDescanso: vi.fn(() => null as { restantes: number; corridos: number } | null),
	llamadas: [] as { evento: unknown; ms: number }[],
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => {
		señales.sonar(...args);
		señales.llamadas.push({ evento: args[0], ms: Date.now() });
	},
	precargar: (...args: unknown[]) => señales.precargar(...args),
}));

vi.mock('$lib/sesion/serie-recien-cerrada', () => ({
	marcarSerieCerrada: vi.fn(),
	tomarSerieCerrada: () => señales.tomarSerieCerrada(),
}));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		leerDescanso: () => señales.leerDescanso(),
		guardarDescanso: vi.fn(),
		modo: () => 'manual',
		enPausa: () => false,
		pausarPorVentana: vi.fn(),
		reanudarPorVentana: vi.fn(),
		devolverFocoReanudar: vi.fn(),
		avisarDescanso: vi.fn(),
		toqueTardio: () => false,
	},
}));

vi.mock('$lib/sesion/acompanante', () => ({
	acompanante: { pausar: vi.fn(), anticipar: vi.fn() },
}));

vi.mock('$lib/sesion/aviso-de-sesion', () => ({
	avisarSesion: vi.fn(),
	limpiarAvisoSesion: vi.fn(),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({ corregirUltimaSerie: vi.fn() }));

vi.mock('$lib/haptica/vibrar', () => ({ vibrar: vi.fn() }));

vi.mock('$lib/catalogo/consultas', () => ({
	obtenerEjercicio: (id: string) => ({
		id,
		nombre: 'Sentadilla',
		medido_en: 'repeticiones',
		descripcion: 'Una sentadilla',
	}),
}));

vi.mock('$lib/sesion/anuncios-de-serie', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sesion/anuncios-de-serie')>();
	return {
		...mod,
		avisoDelDescanso: (total: number, restantes: number) => mod.avisoDelDescanso(
			total, restantes, total - restantes, SIGUIENTE,
		),
	};
});

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

import DescansoSesion from './DescansoSesion.svelte';

function sesion(duracion: number): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: [{
			ejercicio_id: 'ej-uno',
			series: 3,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: duracion,
		}],
		indice_ejercicio: 0,
		indice_serie: 1,
		ejecutados: [{
			ejercicio_id: 'ej-uno',
			series_planificadas: 3,
			series_completadas: 1,
			reps_planificadas: 10,
			reps_reales: [10],
			rir_declarado: [null],
			zonas_dolor_reportadas: [],
		}],
		descanso_pendiente: 'vuelta',
		cancelada_por_dolor: false,
	};
}

function botonSumarDescanso(): HTMLButtonElement {
	const boton = Array.from(document.body.querySelectorAll('button')).find(
		(b) => b.textContent?.trim() === M.sesion.botonSumarDescanso,
	);
	if (!boton) throw new Error('no aparece el botón de sumar descanso');
	return boton;
}

describe('las voces del descanso', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('animaciones', 'desactivadas');
		señales.sonar.mockClear();
		señales.precargar.mockClear();
		señales.llamadas.length = 0;
		señales.tomarSerieCerrada.mockReturnValue(false);
		señales.leerDescanso.mockReturnValue(null);
		vi.useFakeTimers();
		vi.setSystemTime(0);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
	});

	it.each([45, 60, 90, 180])('en un descanso de %i s suena una vez en la mitad', async (duracion) => {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(duracion),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		const mitad = Math.floor(duracion / 2);
		await vi.advanceTimersByTimeAsync((duracion - mitad - 2) * 1000);
		flushSync();
		expect(señales.sonar).not.toHaveBeenCalledWith('kin-descanso');
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(señales.sonar.mock.calls.filter((c) => c[0] === 'kin-descanso')).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();
		expect(señales.sonar.mock.calls.filter((c) => c[0] === 'kin-descanso')).toHaveLength(1);

		const disparo = señales.llamadas.find((c) => c.evento === 'kin-descanso');
		const corridos = Math.round(disparo!.ms / 1000);
		const restantes = duracion - corridos;
		expect(avisoDelDescanso(duracion, restantes, corridos, SIGUIENTE)).toBeNull();
		expect(avisoDelDescanso(duracion, restantes + 1, corridos - 1, SIGUIENTE)).toBeNull();
	});

	it('precarga la celebración y el cierre de serie al montar', () => {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		expect(señales.precargar).toHaveBeenCalledWith('kin-celebra-serie');
		expect(señales.precargar).toHaveBeenCalledWith('kin-celebra-sesion');
	});

	it('al cerrar una serie suena a los 250 ms sin depender del movimiento', async () => {
		señales.tomarSerieCerrada.mockReturnValue(true);
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		expect(señales.sonar).not.toHaveBeenCalledWith('kin-celebra-serie');
		await vi.advanceTimersByTimeAsync(249);
		flushSync();
		expect(señales.sonar).not.toHaveBeenCalledWith('kin-celebra-serie');
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(señales.sonar).toHaveBeenCalledWith('kin-celebra-serie');
	});

	it('al retomar pasada la mitad no suena', async () => {
		señales.leerDescanso.mockReturnValue({ restantes: 20, corridos: 160 });
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(180),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(25000);
		flushSync();
		expect(señales.sonar).not.toHaveBeenCalledWith('kin-descanso');
	});

	it('al sumar 30 segundos la voz pasa a la mitad del restante nuevo', async () => {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();
		botonSumarDescanso().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(45_000);
		flushSync();

		const disparos = señales.llamadas.filter((c) => c.evento === 'kin-descanso');
		expect(disparos).toHaveLength(1);
		expect(Math.round(disparos[0]!.ms / 1000)).toBe(49);
	});

	it('la línea de después del descanso reparte las palabras con text-balance', () => {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		const linea = Array.from(document.body.querySelectorAll('p')).find(
			(p) => p.textContent === M.sesion.lineaDespues('Sentadilla', 2, 3),
		);
		expect(linea).toBeDefined();
		expect(linea?.classList.contains('text-balance')).toBe(true);
	});

	it('«Después» y la guía van debajo de la tarima, fuera de la escena', () => {
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		const tarima = document.querySelector('[style*="--figura-fondo"]') as HTMLElement;
		const cuerpo = tarima.querySelector('.cuerpo') as HTMLElement;
		const pie = tarima.querySelector('.pie') as HTMLElement;
		expect(cuerpo.textContent).not.toContain(M.sesion.lineaDespues('Sentadilla', 2, 3));
		expect(cuerpo.querySelector('[data-estado]')).toBeNull();
		expect(pie.textContent).toContain(M.sesion.lineaDespues('Sentadilla', 2, 3));
		expect(pie.querySelector('[data-estado]')).not.toBeNull();
	});

	it('el reloj sigue al lado de Kin y termina al menos 24 px por encima de la suela', () => {
		const fuente = readFileSync('src/lib/components/DescansoSesion.svelte', 'utf-8');
		const escena = fuente.match(/\.escena\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		const reloj = fuente.match(/\.escena \.text-center\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		const contenido = fuente.match(/\.contenido\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(escena).toMatch(/flex-wrap:\s*wrap-reverse/);
		expect(escena).toMatch(/align-items:\s*flex-start/);
		expect(reloj).toMatch(/margin-bottom:\s*1\.5rem/);
		expect(contenido).toMatch(/z-index:\s*1/);
		instancia = mount(DescansoSesion, {
			target: document.body,
			props: {
				sesion: sesion(60),
				onFinDescanso: vi.fn(),
				onAbrirReporteDolor: vi.fn(),
				onTerminarSesion: vi.fn(),
			},
		});
		flushSync();
		const fila = document.querySelector('.cuerpo .escena') as HTMLElement;
		expect(fila.querySelector('.kin [data-figura]')).not.toBeNull();
		expect(fila.querySelector('.anillo-tiempo')).not.toBeNull();
	});
});
