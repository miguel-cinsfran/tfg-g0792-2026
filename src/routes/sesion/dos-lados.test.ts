// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { crearPiloto, type EfectosPiloto } from '$lib/sesion/conducir-piloto';
import { armarEntrada, opcionesDePreparacion } from '$lib/sesion/entrada-piloto';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { aplicarSerieCompletada, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { establecerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { SesionEnCurso } from '$lib/motor/schema';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const ESTOCADA = 'ej-060-uni-zancada-estatica';
const FLEXION = 'ej-004-push-h-flexion-estandar';
const CRUZADA = 'ej-073-core-extension-cruzada';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	precargarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarYaMock: vi.fn(),
	vibrarMock: vi.fn(),
	callarFondoMock: vi.fn(),
	reproducirFondoMock: vi.fn(),
	generarSesionMock: vi.fn(),
	comenzarMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	completarSerieMock: vi.fn(),
	enfocarMock: vi.fn(),
	cerrarResultado: null as unknown,
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/foco', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/a11y/foco')>();
	return {
		...real,
		enfocarPrincipal: (ref: HTMLElement | null | undefined) => {
			estadoMock.enfocarMock(ref);
			real.enfocarPrincipal(ref);
		},
	};
});
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (t: string) => { estadoMock.anunciarYaMock(t); estadoMock.anunciarPoliteMock(t); },
	anunciarEnTurno: (t: string) => estadoMock.anunciarPoliteMock(t),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonarMock(...a),
	precargar: (...a: unknown[]) => estadoMock.precargarMock(...a), sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: (...a: unknown[]) => estadoMock.callarFondoMock(...a),
	reproducirFondo: (...a: unknown[]) => estadoMock.reproducirFondoMock(...a),
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => estadoMock.vibrarMock(...a) }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({ progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }) }));
vi.mock('$lib/motor/progresion-sugerida', () => ({ evaluarSugerenciasDeCierre: () => [] }));
vi.mock('$lib/db/sesiones', () => ({ obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorialMock(...a) }));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...a: unknown[]) => estadoMock.comenzarMock(...a),
	restaurar: () => {},
	completarSerie: (...a: unknown[]) => {
		estadoMock.completarSerieMock(...a);
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, a[0] as number, a[1] as number | null, a[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...a: unknown[]) => {
		estadoMock.siguienteEjercicioMock(...a);
		if (estadoMock.sesionActual) {
			estadoMock.sesionActual.indice_ejercicio += 1;
			estadoMock.sesionActual.indice_serie = 0;
		}
	},
	omitirEjercicio: (ahora: number) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, omitirEjercicioMotor(estadoMock.sesionActual, ahora));
		}
	},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => estadoMock.cerrarResultado,
}));
vi.mock('$lib/motor/generador', () => ({ generarSesion: (...a: unknown[]) => estadoMock.generarSesionMock(...a) }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const AVISO_CRUCADO = '¡Cada repetición son los dos lados, por eso dura 6 segundos!';
const AVISO_CAMBIO = '¡Te aviso cuándo cambiar de lado!';

function slot(ejercicio_id: string, reps_objetivo: number, descanso = 60): SesionEnCurso['plan'][number] {
	return { ejercicio_id, series: 2, reps_objetivo, rir_objetivo: 2, descanso_segundos: descanso };
}

describe('avisos de los dos lados con el cableado real', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let idSesion = 0;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		localStorage.setItem('sesion-seg-por-rep', '3');
		localStorage.setItem('animaciones', 'desactivadas');
		establecerCatalogo(catalogo);
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.cerrarResultado = null;
		for (const mock of [
			estadoMock.gotoMock, estadoMock.sonarMock, estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock, estadoMock.anunciarYaMock, estadoMock.vibrarMock,
			estadoMock.completarSerieMock, estadoMock.siguienteEjercicioMock, estadoMock.enfocarMock,
		]) {
			mock.mockReset();
		}
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({
			plan: [], patrones_sin_pool: [], patrones_fuera_del_plan: [],
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montar(plan: SesionEnCurso['plan'], preparacion: number): Promise<void> {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-preparacion-seg', String(preparacion));
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000 + idSesion++,
			plan, indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
		};
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	function dichos(parte: string): string[] {
		return estadoMock.anunciarPoliteMock.mock.calls
			.map((c) => String(c[0]))
			.filter((texto) => texto.includes(parte));
	}

	function boton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find((el) => el.textContent?.trim() === texto);
	}

	it('primera serie de estocada y de extensión cruzada: cada aviso una sola vez', async () => {
		await montar([slot(ESTOCADA, 2)], 60);
		await avanzar(1_500);
		expect(dichos(AVISO_CAMBIO)).toHaveLength(1);
		await avanzar(160_000);
		expect(dichos(AVISO_CAMBIO)).toHaveLength(1);
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';

		await montar([slot(CRUZADA, 2)], 60);
		await avanzar(1_500);
		expect(dichos(AVISO_CRUCADO)).toHaveLength(1);
		await avanzar(170_000);
		expect(dichos(AVISO_CRUCADO)).toHaveLength(1);
	});

	it('registrar 7 de 8 dice por lado solo si el ejercicio terminado es la estocada', async () => {
		await montar([slot(ESTOCADA, 8), slot(FLEXION, 8)], 10);
		await avanzar(31_000);
		boton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(1_500);
		expect(dichos('con 7 repeticiones por lado')).toHaveLength(1);
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';

		estadoMock.anunciarPoliteMock.mockClear();
		await montar([slot(FLEXION, 8), slot(ESTOCADA, 8)], 10);
		await avanzar(31_000);
		boton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(1_500);
		expect(dichos('con 7 repeticiones')).toHaveLength(1);
		expect(dichos('por lado')).toHaveLength(0);
	});
});

describe('opción intermedia de la extensión cruzada', () => {
	const ajustes = { modo: 'automatico' as const, segPorRep: 3, prep: 15 };
	const slotCruzada = { ejercicio_id: CRUZADA, series: 2, reps_objetivo: 8 };

	beforeEach(() => {
		vi.useFakeTimers();
		establecerCatalogo(catalogo);
	});
	afterEach(() => {
		establecerCatalogo([]);
		vi.useRealTimers();
	});

	function dichosEnPreparacion(reps: number, preparacion: number): string[] {
		const graba = vi.fn();
		const efectos: EfectosPiloto = {
			musica: { anticipar: () => {}, empezar: () => {}, pausar: () => {}, libre: () => {} },
			sonar: () => {},
			vibrar: () => {},
			anunciar: () => {},
			avisar: graba,
			anunciarPausa: () => {},
			alEstado: () => {},
			alSostenerTerminado: () => {},
			alRitmoTerminado: () => {},
		};
		const piloto = crearPiloto(efectos);
		const s = { ...slotCruzada, reps_objetivo: reps };
		const opciones = opcionesDePreparacion(s, { ...ajustes, prep: preparacion }, false, null, true);
		piloto.entrar(armarEntrada(s, { ...ajustes, prep: preparacion }, false), opciones);
		vi.advanceTimersByTime(1_500);
		return graba.mock.calls.map((c) => String(c[0]));
	}

	it('con 15 s de preparación dice cantidad y aviso largo para 8 y para 12 repeticiones', () => {
		expect(dichosEnPreparacion(8, 15)).toEqual([`8 repeticiones. ${AVISO_CRUCADO}`]);
		expect(dichosEnPreparacion(12, 15)).toEqual([`12 repeticiones. ${AVISO_CRUCADO}`]);
	});

	it('con 10 s de preparación se queda con el aviso corto', () => {
		const [dicho] = dichosEnPreparacion(8, 10);
		expect(dicho).toContain(M.sesion.avisoExtensionCruzadaCorto);
		expect(dicho).not.toContain('por eso dura');
	});
});
