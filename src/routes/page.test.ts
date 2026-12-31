// @vitest-environment jsdom
//
// Pantalla de inicio: el botón "Empezar entrenamiento" avisa cuando hay
// una sesión sin terminar. Con sesión guardada se llama "Continuar
// sesión" (M.inicio.botonEmpezarEntrenamientoSesion); sin sesión,
// conserva el nombre de siempre. La aserción va sobre el nombre
// accesible, nunca sobre clases ni sobre la presencia del SVG.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaInicio from './+page.svelte';
import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
import { KIN_BASTON_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';
import { formatearFechaCorta } from '$lib/mensajes/formato';
import { fraseDeKin } from '$lib/kin/situacion';
import type { DatosSaludoKin } from '$lib/mensajes/saludos-kin';
import { etiquetaTipoSesion } from '$lib/catalogo/etiquetas';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import type { SesionEnCursoGuardada } from '$lib/db/db';
import type { EjercicioPlanificado, EstadoEjercicio, SesionCompletada } from '$lib/motor/schema';

function datosSaludo(overrides: Partial<DatosSaludoKin> = {}): DatosSaludoKin {
	return {
		nombre: 'Persona de prueba',
		ahora: Date.now(),
		diasSemana: 3,
		meta: 3,
		hechasSemana: 0,
		faltanSemana: 3,
		racha: 0,
		ejercicio: 'flexión en pared',
		aMediasFaltan: 0,
		diaUltima: 'ayer',
		saludoTemporal: 'Buenas tardes',
		...overrides,
	};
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

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as SesionCompletada[],
	estados: [] as EstadoEjercicio[],
	sesionEnCurso: null as SesionEnCursoGuardada | null,
	plan: [] as EjercicioPlanificado[],
	duracionEstimadaSeg: 1318,
	segundosVistaPrevia: undefined as number | undefined,
	obtenerSesionEnCursoMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: () => {},
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve(estadoMock.estados),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
}));

vi.mock('$lib/motor/vista-previa', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/motor/vista-previa')>();
	const { decidirTipo } = await import('$lib/motor/split');
	return {
		...mod,
		obtenerVistaPrevia: (...args: Parameters<typeof mod.obtenerVistaPrevia>) => {
			estadoMock.segundosVistaPrevia = args[4];
			return {
				tipo: decidirTipo(args[0].dias_semana, args[0].nivel_experiencia, args[2]).tipo,
				plan: estadoMock.plan,
				patrones_sin_pool: [],
				patrones_fuera_del_plan: [],
				decisiones: [],
				duracionEstimadaSeg: estadoMock.duracionEstimadaSeg,
			};
		},
	};
});

beforeEach(() => {
	estadoMock.plan = [];
	estadoMock.duracionEstimadaSeg = 1318;
	localStorage.setItem('animaciones', 'desactivadas');
});

describe('Inicio sin anuncio de llegada', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('no dice Inicio listo al entrar', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')).not.toBeNull();
		});
		await new Promise((r) => setTimeout(r, 50));
		flushSync();

		const anuncios = estadoMock.anunciarPoliteMock.mock.calls.flat().join(' | ');
		expect(`${anuncios} ${document.body.textContent}`).not.toContain('Inicio listo');
		expect(document.body.textContent).not.toContain(M.inicio.progresoTitulo);
		expect(document.body.textContent).toContain(fraseDeKin('primera', datosSaludo()));
	});
});

describe('Inicio - tarjeta Progreso', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({
			dias_semana: 3,
			fecha_primera_sesion: null,
		});
		estadoMock.historial = [{
			id: 'sesion-hoy',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 30,
			cancelada_por_dolor: false,
		}];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('la tarjeta se llama Esta semana, no dice el número y sale sin fecha de primera sesión', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			const texto = document.body.textContent ?? '';
			const marcas = [...document.body.querySelectorAll<HTMLElement>('div[aria-hidden="true"] > span')].map((m) => m.className.includes('bg-logro'));
			expect([texto.includes('Esta semana'), texto.includes('Días entrenados: 1 de 3.'), texto.includes('Semana 3.'), texto.includes('días días'), marcas]).toEqual([true, true, false, false, [true, false, false]]);
		});
	});
});
describe('Boton "Empezar entrenamiento" con sesion en curso', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function nombreAccesible(boton: HTMLButtonElement): string {
		return boton.getAttribute('aria-label') ?? boton.textContent?.trim() ?? '';
	}

	it('sin sesion guardada: el boton conserva el nombre de siempre', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamiento,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});

		expect(nombreAccesible(boton)).toBe(M.inicio.botonEmpezarEntrenamiento);
		expect(
			Array.from(document.body.querySelectorAll('button')).some(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamientoSesion,
			),
		).toBe(false);
	});

	it('con sesion guardada: el nombre accesible avisa y el de siempre desaparece', async () => {
		estadoMock.sesionEnCurso = {
			id: 1,
			guardada_en: Date.now(),
			sesion: {
				tipo: 'FULL_BODY',
				fecha_inicio: Date.now(),
				plan: [],
				indice_ejercicio: 0,
				indice_serie: 0,
				ejecutados: [],
				cancelada_por_dolor: false,
			},
		};
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(estadoMock.sesionEnCurso);

		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamientoSesion,
			);
			expect(b).toBeDefined();
		});
		expect(
			Array.from(document.body.querySelectorAll('button')).some(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamiento,
			),
		).toBe(false);
	});
});

describe('Inicio - figuras y nombres de la próxima sesión', () => {
	let instancia: ReturnType<typeof mount>;

	// Cada figura se identifica por su dibujo: comparar los dibujos en orden
	// detecta tanto una figura que falta como un cambio de orden.
	function dibujoReferencia(
		id: string,
		props: Record<string, unknown>,
		sinSuelo = false,
	): string {
		const referencia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id, ...props },
		});
		flushSync();
		const svg = document.querySelector('svg')!;
		if (sinSuelo) {
			svg.querySelector('path.ent[d="M4 91L96 91"]')?.remove();
			svg.firstChild?.remove();
		}
		const dibujo = svg.innerHTML;
		unmount(referencia);
		document.body.innerHTML = '';
		return dibujo;
	}

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return {
			ejercicio_id,
			series: 2,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 60,
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('la lista numerada lleva la figura chica a la izquierda de cada nombre', async () => {
		const ids = [
			'ej-001-push-h-flexion-pared',
			'ej-002-push-h-flexion-inclinada',
			'ej-003-push-h-flexion-rodillas',
		];
		estadoMock.plan = ids.map(slot);
		const esperados = ids.map((id) =>
			dibujoReferencia(id, { tamano: '3rem', clase: 'max-w-full h-auto shrink-0' }));
		const esperadoGrande = dibujoReferencia(KIN_BASTON_ID, { panel: true, encuadrar: true, clase: 'w-full h-auto' }, true);
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const lista = await vi.waitFor(() => {
			const l = document.querySelector('ol');
			expect(l).not.toBeNull();
			return l as HTMLElement;
		});
		const filas = Array.from(lista.querySelectorAll('li'));
		expect(filas.map((li) => li.textContent?.trim())).toEqual([
			'Flexión en pared',
			'Flexión inclinada en superficie firme',
			'Flexión de rodillas',
		]);
		expect(filas.map((li) => li.querySelector('svg')!.innerHTML)).toEqual(esperados);
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		expect(tarima.querySelectorAll('svg:has(path.pieza)')).toHaveLength(1);
		expect(tarima.querySelector('svg:has(path.pieza)')!.innerHTML).toBe(esperadoGrande);
	});

	it('un plan de uno muestra una figura en la tarima y un solo nombre en la lista', async () => {
		const id = 'ej-004-push-h-flexion-estandar';
		estadoMock.plan = [slot(id)];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const tarima = await vi.waitFor(() => {
			const t = document.querySelector('[style*="--figura-fondo"]');
			expect(t).not.toBeNull();
			return t as HTMLElement;
		});
		expect(tarima.querySelectorAll('svg:has(path.pieza)')).toHaveLength(1);
		const lista = document.querySelector('ol')!;
		expect(Array.from(lista.querySelectorAll('li')).map((li) => li.textContent?.trim())).toEqual([
			'Flexión estándar',
		]);
		expect(lista.querySelectorAll('li svg')).toHaveLength(1);
	});
});

describe('Inicio - el resumen dice la duración del plan', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ duracion_sesion_min: 45 });
		estadoMock.historial = [];
		estadoMock.plan = Array.from({ length: 6 }, (_, i) =>
			slot(`ej-00${i + 1}-push-h-flexion-pared`));
		estadoMock.duracionEstimadaSeg = 1318;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return {
			ejercicio_id,
			series: 2,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 60,
		};
	}

	it('dice unos 20 minutos por la estimación del plan, no los 45 elegidos', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			const frase = M.inicio.proximaSesionResumen(etiquetaTipoSesion('FULL_BODY'), 6, 20);
			const delLector = nodosDelLector(document.body).map((n) => n.trim());
			expect([delLector.includes(frase), delLector.some((n) => n.includes('unos 45 minutos'))]).toEqual([true, false]);
		});
		expect(estadoMock.segundosVistaPrevia, 'Inicio pasa los segundos para estimar').toBe(3);
	});

	it('otra estimación del plan cambia el resumen sin tocar el perfil', async () => {
		estadoMock.duracionEstimadaSeg = 8 * 60;
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			const frase = M.inicio.proximaSesionResumen(etiquetaTipoSesion('FULL_BODY'), 6, 10);
			const delLector = nodosDelLector(document.body).map((n) => n.trim());
			expect([delLector.includes(frase), delLector.some((n) => n.includes('unos 45 minutos'))]).toEqual([true, false]);
		});
	});
});

describe('Inicio - cifras grandes de la próxima sesión', () => {
	let instancia: ReturnType<typeof mount>;

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return {
			ejercicio_id,
			series: 2,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 60,
		};
	}

	function seccionProxima(): HTMLElement {
		const h2 = [...document.body.querySelectorAll('h2')]
			.find((n) => n.textContent?.trim() === M.inicio.proximaSesionTitulo);
		expect(h2, 'sección Próxima sesión').not.toBeUndefined();
		return h2!.parentElement as HTMLElement;
	}

	function bloqueCifras(): HTMLElement {
		const bloque = seccionProxima().querySelector<HTMLElement>('div[aria-hidden="true"]');
		expect(bloque).not.toBeNull();
		return bloque!;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.estados = [];
		estadoMock.plan = Array.from({ length: 6 }, (_, i) =>
			slot(`ej-00${i + 1}-push-h-flexion-pared`));
		estadoMock.duracionEstimadaSeg = 30 * 60;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('muestra 30 minutos y 6 ejercicios, y el lector oye la frase una sola vez', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const frase = M.inicio.proximaSesionResumen(etiquetaTipoSesion('FULL_BODY'), 6, 30);
		await vi.waitFor(() => expect(seccionProxima().querySelector('ol')).not.toBeNull());

		const delLector = nodosDelLector(document.body).map((n) => n.trim());
		expect(delLector.filter((n) => n === frase)).toHaveLength(1);
		const ocultos = [...document.querySelectorAll('[aria-hidden="true"]')];
		expect(ocultos.some((e) => e.textContent?.includes(frase))).toBe(false);
		const bloque = bloqueCifras();
		expect([...bloque.querySelectorAll('p > span')].map((s) => s.textContent?.trim())).toEqual(['30', '6']);
		expect(bloque.textContent).toMatch(/30\s*minutos/);
		expect(bloque.textContent).toMatch(/6\s*ejercicios/);
	});

	it('con un plan de 1 ejercicio usa el singular de ejercicio', async () => {
		estadoMock.plan = [slot('ej-004-push-h-flexion-estandar')];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const frase = M.inicio.proximaSesionResumen(etiquetaTipoSesion('FULL_BODY'), 1, 30);
		await vi.waitFor(() => expect(seccionProxima().querySelector('ol')).not.toBeNull());

		const delLector = nodosDelLector(document.body).map((n) => n.trim());
		expect(delLector.filter((n) => n === frase)).toHaveLength(1);
		const bloque = bloqueCifras();
		expect([...bloque.querySelectorAll('p > span')].map((s) => s.textContent?.trim())).toEqual(['30', '1']);
		expect(bloque.textContent).toMatch(/1\s*ejercicio\b/);
		expect(bloque.textContent).not.toMatch(/1\s*ejercicios/);
	});
});

describe('Inicio - la tarima según el estado de Kin', () => {
	let instancia: ReturnType<typeof mount>;

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return {
			ejercicio_id,
			series: 2,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 60,
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.estados = [];
		estadoMock.plan = [slot('ej-001-push-h-flexion-pared')];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('con la sesión pendiente, Kin espera con el bastón sobre la tarima activa', async () => {
		estadoMock.historial = [];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => expect(document.querySelector('.tarima')).not.toBeNull());
		expect(document.querySelector('.tarima')!.classList.contains('activa')).toBe(true);
	});

	it('con el día ya entrenado, la tarima queda la de siempre', async () => {
		estadoMock.historial = [{
			id: 'hoy',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: false,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => expect(document.querySelector('.tarima')).not.toBeNull());
		expect(document.querySelector('.tarima')!.classList.contains('activa')).toBe(false);
	});
});

describe('Inicio - el estado de Kin', () => {
	let instancia: ReturnType<typeof mount>;
	const PRIMERO = 'ej-001-push-h-flexion-pared';
	const EN_CURSO = 'ej-002-push-h-flexion-inclinada';

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return {
			ejercicio_id,
			series: 2,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 60,
		};
	}

	function dibujoReferencia(id: string, props: Record<string, unknown>): string {
		const referencia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id, ...props },
		});
		flushSync();
		const svg = document.querySelector('svg')!;
		svg.querySelector('path.ent[d="M4 91L96 91"]')?.remove();
		svg.firstChild?.remove();
		const dibujo = svg.innerHTML;
		unmount(referencia);
		document.body.innerHTML = '';
		return dibujo;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.plan = [slot(PRIMERO)];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	async function dibujoDeLaTarima(): Promise<string> {
		const tarima = await vi.waitFor(() => {
			const t = document.querySelector('[style*="--figura-fondo"]');
			expect(t).not.toBeNull();
			return t as HTMLElement;
		});
		return tarima.querySelector('svg:has(path.pieza)')!.innerHTML;
	}

	it('con sesión en curso muestra a Kin esperando de pie', async () => {
		const esperado = dibujoReferencia(KIN_BASTON_ID, { panel: true, encuadrar: true, clase: 'w-full h-auto' });
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue({
			id: 1,
			guardada_en: Date.now(),
			sesion: {
				tipo: 'FULL_BODY',
				fecha_inicio: Date.now(),
				plan: [slot(EN_CURSO)],
				indice_ejercicio: 0,
				indice_serie: 0,
				ejecutados: [],
				cancelada_por_dolor: false,
			},
		});
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		expect(await dibujoDeLaTarima()).toBe(esperado);
	});

	it('con una sesión completada hoy muestra a Kin en reposo', async () => {
		const esperado = dibujoReferencia(KIN_REPOSO_ID, { panel: true, encuadrar: true, clase: 'w-full h-auto', bastonEnPiso: 'delante' });
		estadoMock.historial = [{
			id: 'hoy',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: false,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		expect(await dibujoDeLaTarima()).toBe(esperado);
		expect(document.body.textContent).toContain(fraseDeKin('entrenoHoy', datosSaludo({ hechasSemana: 1, faltanSemana: 2 })));
	});

	it('con una sesión completada ayer muestra a Kin esperando de pie', async () => {
		const esperado = dibujoReferencia(KIN_BASTON_ID, { panel: true, encuadrar: true, clase: 'w-full h-auto' });
		estadoMock.historial = [{
			id: 'ayer',
			fecha: Date.now() - 24 * 60 * 60 * 1000,
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: false,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		expect(await dibujoDeLaTarima()).toBe(esperado);
	});

	it('con una sesión cancelada hoy muestra a Kin esperando de pie', async () => {
		const esperado = dibujoReferencia(KIN_BASTON_ID, { panel: true, encuadrar: true, clase: 'w-full h-auto' });
		estadoMock.historial = [{
			id: 'hoy-cancelada',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: true,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		expect(await dibujoDeLaTarima()).toBe(esperado);
	});
});

describe('Inicio - días desde que se reportó el dolor', () => {
	let instancia: ReturnType<typeof mount>;
	const dia = 86_400_000;

	function bloqueado(fecha_bloqueo: number | null): EstadoEjercicio {
		return {
			ejercicio_id: 'ej-001-push-h-flexion-pared',
			series_objetivo: 3,
			reps_objetivo: 8,
			bloqueado: true,
			razon_bloqueo: 'Dolor en muñecas',
			fecha_bloqueo,
			fecha_revision: Date.now() - 1000,
			fecha_ultimo_uso: null,
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.plan = [];
		estadoMock.estados = [];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	async function montarCon(fecha_bloqueo: number | null): Promise<string> {
		estadoMock.estados = [bloqueado(fecha_bloqueo)];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.inicio.ejercicioEnPausaTitulo);
		});
		return document.body.textContent ?? '';
	}

	it('con 56 días desde el bloqueo dice 56, no 28', async () => {
		const texto = await montarCon(Date.now() - 56 * dia);
		expect([texto.includes('Hace 56 días reportaste dolor en muñecas con Flexión en pared.'), texto.includes('Hace 28 días')]).toEqual([true, false]);
	});

	it('con un día dice «Hace 1 día» en singular', async () => {
		const texto = await montarCon(Date.now() - dia);
		expect(texto).toContain('Hace 1 día reportaste dolor en muñecas con Flexión en pared.');
		expect(texto).not.toContain('Hace 1 días');
	});

	it('la pregunta por el dolor no compite con iniciar: hay un solo botón principal', async () => {
		await montarCon(Date.now() - 28 * dia);
		const principales = [...document.body.querySelectorAll('button')]
			.filter((b) => b.classList.contains('bg-accion'))
			.map((b) => b.textContent?.trim());
		expect(principales).toEqual([M.inicio.botonEmpezarEntrenamiento]);
	});

	it('sin fecha de bloqueo no dice un número de días', async () => {
		const texto = await montarCon(null);
		expect(texto).toContain('Reportaste dolor en muñecas con Flexión en pared.');
		expect(texto).not.toContain('Hace');
	});
});

describe('la risa de Kin en Inicio', () => {
	let instancia: ReturnType<typeof mount>;

	function risas(): unknown[] {
		return estadoMock.sonarMock.mock.calls.filter((c) => c[0] === 'kin-feliz');
	}

	async function montar(historial: typeof estadoMock.historial): Promise<void> {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ dias_semana: 1 });
		estadoMock.historial = historial;
		estadoMock.sesionEnCurso = null;
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		popularCatalogo(catalogoRaw);
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	const hoy = {
		id: 'hoy',
		fecha: Date.now(),
		tipo: 'FULL_BODY' as const,
		ejercicios: [],
		duracion_minutos: 30,
		cancelada_por_dolor: false,
	};

	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('suena una vez a los 1400 ms con completoHoy y no al volver a entrar', async () => {
		estadoMock.sonarMock.mockClear();
		await montar([hoy]);
		await vi.advanceTimersByTimeAsync(1399);
		flushSync();
		expect(risas()).toHaveLength(0);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(risas()).toHaveLength(1);

		unmount(instancia);
		await montar([hoy]);
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(risas()).toHaveLength(1);
	});

	it('no suena con otra situación', async () => {
		estadoMock.sonarMock.mockClear();
		await montar([]);
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(risas()).toHaveLength(0);
	});
});

describe('Inicio - los datos del saludo de aMedias y normal', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ nombre: 'Ana', dias_semana: 3 });
		estadoMock.historial = [];
		estadoMock.estados = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	function slot(ejercicio_id: string): EjercicioPlanificado {
		return { ejercicio_id, series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 };
	}

	it('aMedias no cuenta los ejercicios omitidos anteriores al actual', async () => {
		estadoMock.sesionEnCurso = {
			id: 1,
			guardada_en: Date.now(),
			sesion: {
				tipo: 'FULL_BODY',
				fecha_inicio: Date.now(),
				plan: [
					slot('ej-001-push-h-flexion-pared'),
					slot('ej-002-push-h-flexion-inclinada'),
					slot('ej-003-push-h-flexion-rodillas'),
					slot('ej-004-push-h-flexion-estandar'),
				],
				indice_ejercicio: 1,
				indice_serie: 0,
				ejecutados: [],
				cancelada_por_dolor: false,
			},
		};
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(estadoMock.sesionEnCurso);
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();

		expect(document.querySelector('.globo')?.textContent)
			.toContain('Bueno, bueno. ¡Aquí te tengo de nuevo! Te estaba esperando, Ana. ¡Nos faltan 3 ejercicios!');
	});

	it('normal dice el día de la semana de la última sesión', async () => {
		vi.setSystemTime(new Date(2026, 11, 24, 12, 0, 0));
		estadoMock.perfil = perfilBase({ nombre: 'Ana', dias_semana: 4 });
		estadoMock.historial = [{
			id: 'martes',
			fecha: new Date(2026, 11, 22, 12, 0, 0).getTime(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: false,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();

		expect(document.querySelector('.globo')?.textContent)
			.toContain('La última vez fue el martes, Ana. ¿Hacemos otra?');
	});
});

describe('Inicio - el tipo de la próxima sesión', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4 });
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('sale de la sesión más reciente del historial, no de la última del arreglo', async () => {
		estadoMock.historial = [
			sesionBase({ id: 'reciente', fecha: 3000, tipo: 'UPPER' }),
			sesionBase({ id: 'antigua', fecha: 1000, tipo: 'LOWER' }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(nodosDelLector(document.body).map((n) => n.trim())).toContain(
				M.inicio.proximaSesionResumen(etiquetaTipoSesion('LOWER'), 0, 20),
			);
		});
		expect(document.body.textContent).not.toContain(etiquetaTipoSesion('UPPER'));
	});
});

describe('Inicio - cableado de las frases de Kin con el nombre', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ nombre: 'Ana' });
		estadoMock.historial = [];
		estadoMock.estados = [];
		estadoMock.plan = [{ ejercicio_id: 'ej-001-push-h-flexion-pared', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.sonarMock.mockClear();
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('el botón de Kin dice el nombre en el saludo y al llegar a las cosquillas suena kin-feliz, no kin-doble-toque-1', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		const kin = await vi.waitFor(() => {
			const b = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]' );
			expect(b).not.toBeNull();
			return b!;
		});
		expect(kin.getAttribute('aria-label')).toContain('Ana');
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');

		for (let i = 0; i < 4; i += 1) {
			kin.click();
			flushSync();
			await new Promise((r) => setTimeout(r, 0));
			flushSync();
			vi.advanceTimersByTime(500);
		}
		estadoMock.sonarMock.mockClear();
		kin.click();
		flushSync();
		expect(kin.getAttribute('aria-label')).toBe('Kin: ¡Ja! ¡Me haces cosquillas, Ana!');
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('kin-feliz');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-1');
	});
});

describe('Inicio - el historial en las respuestas de Kin', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ nombre: 'Ana' });
		estadoMock.historial = [];
		estadoMock.estados = [];
		estadoMock.plan = [{ ejercicio_id: 'ej-001-push-h-flexion-pared', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }];
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	async function kinBoton(): Promise<HTMLButtonElement> {
		return vi.waitFor(() => {
			const b = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]');
			expect(b).not.toBeNull();
			return b!;
		});
	}

	it('con una sesión completada hoy, ningún toque de Kin pregunta si íbamos a entrenar', async () => {
		estadoMock.historial = [{
			id: 'hoy',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 20,
			cancelada_por_dolor: false,
		}];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		const kin = await kinBoton();
		const frases: string[] = [];
		for (let i = 0; i < 7; i += 1) {
			kin.click();
			flushSync();
			frases.push(kin.getAttribute('aria-label') ?? '');
			await new Promise((r) => setTimeout(r, 0));
			flushSync();
			vi.advanceTimersByTime(500);
		}
		expect(frases.some((f) => f.includes('¿No íbamos a entrenar'))).toBe(false);
		expect(frases).toContain('Kin: Dame un minuto, Ana, que estoy recuperando el aire.');
	});

	it('con dos sesiones completadas, Kin dice cuántas llevan y la fecha de la primera', async () => {
		const primera = Date.now() - 3 * 24 * 60 * 60 * 1000;
		estadoMock.perfil = perfilBase({ nombre: 'Ana', fecha_primera_sesion: primera });
		estadoMock.historial = [
			{
				id: 'reciente',
				fecha: Date.now() - 2 * 24 * 60 * 60 * 1000,
				tipo: 'FULL_BODY',
				ejercicios: [],
				duracion_minutos: 20,
				cancelada_por_dolor: false,
			},
			{
				id: 'primera',
				fecha: primera,
				tipo: 'FULL_BODY',
				ejercicios: [],
				duracion_minutos: 20,
				cancelada_por_dolor: false,
			},
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		const kin = await kinBoton();
		const frases: string[] = [];
		for (let i = 0; i < 5; i += 1) {
			kin.click();
			flushSync();
			frases.push(kin.getAttribute('aria-label') ?? '');
			await new Promise((r) => setTimeout(r, 0));
			flushSync();
			vi.advanceTimersByTime(500);
		}
		expect(frases).toContain(
			`Kin: Llevamos 2 sesiones, Ana. La primera fue el ${formatearFechaCorta(primera, Date.now())}.`,
		);
	});
});
