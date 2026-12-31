// @vitest-environment jsdom
//
// Plan vacío en /sesion (REQ-RUT-003): cuando generarSesion devuelve un
// plan vacío, la ruta muestra el mensaje del contrato (M.sesion.
// errorPlanVacio, sin literal), lo anuncia assertive UNA vez, ofrece
// como primaria "Revisar mis zonas con dolor" -> /config/dolor y deja
// una sola "Volver al inicio" (el BotonVolver superior). No llama a
// comenzar. Otros errores (sin perfil, REQ-RUT-016) se conservan.
//
// Resumen de cierre: un ejecutado con cero series
// completadas (dolor antes de la primera serie) no aparece en "Ejercicios
// que hiciste".

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { mensajePara } from '$lib/errores/mensajes';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import type { SesionCompletada, SesionEnCurso } from '$lib/motor/schema';
import type { SesionEnCursoGuardada } from '$lib/db/db';

const reporteMock = vi.hoisted(() => ({
	buscar: vi.fn(),
}));

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	precargarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	vibrarMock: vi.fn(),
	callarFondoMock: vi.fn(),
	reproducirFondoMock: vi.fn(),
	generarSesionMock: vi.fn(),
	comenzarMock: vi.fn(),
	registrarDolorMock: vi.fn(),
	corregirDolorMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	sustituirMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	borrarSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	progresarMock: vi.fn(),
	retrocederMock: vi.fn(),
	evaluarMock: vi.fn(),
	guardarEstadoMock: vi.fn(),
	cambiarVarianteActualMock: vi.fn(),
	// null salvo en el describe de resumen de cierre: ahí simula una
	// sesión en curso ya cargada, sin pasar por comenzar()/generarSesion.
	sesionActual: null as SesionEnCurso | null,
	cerrarResultado: {} as SesionCompletada,
	cerrarMock: vi.fn(),
	restaurarMock: vi.fn(),
	descartarMock: vi.fn(),
	cancelarMock: vi.fn(),
	completarSerieMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

// Sonido, háptica y música: fuera del foco del test.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: (...args: unknown[]) => estadoMock.precargarMock(...args), sonidosActivados: () => false,
}));

vi.mock('$lib/sonido/musica', () => ({
	callarFondo: (...args: unknown[]) => estadoMock.callarFondoMock(...args),
	reproducirFondo: (...args: unknown[]) => estadoMock.reproducirFondoMock(...args),
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args),
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args),
}));

// Fuentes de datos: mockeadas para no tocar Dexie real.
vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: (...args: unknown[]) => estadoMock.guardarEstadoMock(...args),
	cambiarVarianteActual: (...args: unknown[]) => estadoMock.cambiarVarianteActualMock(...args),
}));

vi.mock('$lib/motor/progresion', () => ({
	progresar: (...args: unknown[]) => estadoMock.progresarMock(...args),
	retroceder: (...args: unknown[]) => estadoMock.retrocederMock(...args),
}));

vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: (...args: unknown[]) => estadoMock.evaluarMock(...args),
	evaluarSugerenciasDeCierre: (...args: unknown[]) => estadoMock.evaluarMock(...args),
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...args: unknown[]) => estadoMock.obtenerHistorialMock(...args),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
	borrarSesionEnCurso: (...args: unknown[]) => estadoMock.borrarSesionEnCursoMock(...args),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...args: unknown[]) => estadoMock.comenzarMock(...args),
	restaurar: (...args: unknown[]) => estadoMock.restaurarMock(...args),
	completarSerie: (...args: unknown[]) => {
		estadoMock.completarSerieMock(...args);
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, args[0] as number, args[1] as number | null, args[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...args: unknown[]) => estadoMock.siguienteEjercicioMock(...args),
	omitirEjercicio: (ahora: number) => {
		estadoMock.siguienteEjercicioMock(ahora);
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, omitirEjercicioMotor(estadoMock.sesionActual, ahora));
		}
	},
	registrarDolor: (...args: unknown[]) => estadoMock.registrarDolorMock(...args),
	corregirDolor: (...args: unknown[]) => estadoMock.corregirDolorMock(...args),
	sustituir: (...args: unknown[]) => estadoMock.sustituirMock(...args),
	cancelar: (...args: unknown[]) => estadoMock.cancelarMock(...args),
	descartar: (...args: unknown[]) => estadoMock.descartarMock(...args),
	cerrar: async (...args: unknown[]) => {
		estadoMock.cerrarMock(...args);
		return estadoMock.cerrarResultado as SesionCompletada;
	},
}));

// La búsqueda del reporte se observa sin cambiar lo que hace: registra los
// argumentos y delega en la implementación real.
vi.mock('$lib/sesion/reporte-dolor', async () => {
	const real = await vi.importActual<typeof import('$lib/sesion/reporte-dolor')>(
		'$lib/sesion/reporte-dolor',
	);
	return {
		...real,
		buscarSustitutoDelReporte: (...args: unknown[]) => {
			reporteMock.buscar(...args);
			return real.buscarSustitutoDelReporte(
				...(args as Parameters<typeof real.buscarSustitutoDelReporte>),
			);
		},
	};
});

// El generador: el test decide el plan (vacío para REQ-RUT-003).
vi.mock('$lib/motor/generador', () => ({
	generarSesion: (...args: unknown[]) => estadoMock.generarSesionMock(...args),
}));

// jsdom no trae ResizeObserver (BarraAccion lo usa en mount); stub inerte.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('Plan vacio en /sesion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.comenzarMock.mockReset();
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.borrarSesionEnCursoMock.mockReset();
		estadoMock.borrarSesionEnCursoMock.mockResolvedValue(undefined);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	async function montarConPlanVacio(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.errorPlanVacio);
		});
	}

	it('plan vacio: el foco aterriza en el h1 de la pantalla', async () => {
		await montarConPlanVacio();

		const h1 = document.body.querySelector('h1');
		expect(h1).not.toBeNull();
		expect(document.activeElement).toBe(h1);
	});

	it('plan vacio: mensaje del contrato, anuncio assertive una vez y sin comenzar', async () => {
		await montarConPlanVacio();

		expect(document.body.textContent).toContain(M.sesion.errorPlanVacio);
		expect(document.body.textContent).not.toContain('No hay ejercicios disponibles para hoy');
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(M.sesion.errorPlanVacio);
		expect(estadoMock.comenzarMock).not.toHaveBeenCalled();
	});

	it('plan vacio: la primaria "Revisar mis zonas con dolor" navega a /config/dolor', async () => {
		await montarConPlanVacio();

		const primaria = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.sesion.botonRevisarZonas,
		);
		expect(primaria).toBeDefined();
		primaria?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/dolor');
	});

	it('plan vacio: una sola "Volver al inicio" (el BotonVolver superior)', async () => {
		await montarConPlanVacio();

		const volverInicio = Array.from(document.body.querySelectorAll('button')).filter(
			(b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === M.sesion.botonVolverInicio,
		);
		expect(volverInicio.length).toBe(1);
	});

	it('otro error de generacion (Dexie): conserva el boton inline a / y no genera', async () => {
		// La rama {:else} del bloque de error (otra causa que el plan
		// vacío) debe conservar su comportamiento actual: botón inline
		// "Volver al inicio" -> '/'. El caso "sin perfil" no es
		// alcanzable aquí: la guarda !perfil corta antes y el layout
		// redirige a /onboarding; el error de Dexie es la "otra causa"
		// viva del escenario REQ-RUT-016.
		estadoMock.obtenerHistorialMock.mockRejectedValue({ code: 'ERR-DB-READ' });
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(mensajePara('ERR-DB-READ'));
		});

		expect(estadoMock.generarSesionMock).not.toHaveBeenCalled();
		const inline = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.sesion.botonVolverInicio,
		);
		expect(inline).toBeDefined();
		inline?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/');
	});
});

describe('Resumen de cierre: ejercicios sin series completadas', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		// Una sesión en curso ya cargada en memoria, en su último (único)
		// ejercicio: alcanza con completar esa serie para que el cierre
		// dispare. Sin catálogo cargado, la pantalla cae al id crudo por
		// ejercicio; sirve igual para distinguir cuál entró a la lista.
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-hecho', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
		// Lo que devuelve el cierre no depende de la sesión de arriba (está
		// mockeado): incluye el ejecutado sin series que dejo registrarZonasDolor
		// (dolor.ts) junto a uno hecho de verdad.
		estadoMock.cerrarResultado = {
			id: 'sesion-test-cierre',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [
				{
					ejercicio_id: 'ej-dolor-sin-series',
					series_planificadas: 3,
					series_completadas: 0,
					reps_planificadas: 10,
					reps_reales: [],
					rir_declarado: [],
					zonas_dolor_reportadas: ['hombros'],
				},
				{
					ejercicio_id: 'ej-hecho',
					series_planificadas: 1,
					series_completadas: 1,
					reps_planificadas: 10,
					reps_reales: [10],
					rir_declarado: [null],
					zonas_dolor_reportadas: [],
				},
			],
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
	});

	it('el ejecutado con cero series no entra a "Ejercicios realizados"', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonSerieTerminada,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		boton.click();
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.ejerciciosHechosTitulo);
		});
		expect(document.body.textContent).toContain('ej-hecho');
		expect(document.body.textContent).not.toContain('ej-dolor-sin-series');
	});
});

describe('Foco al arrancar el sosten de un ejercicio en segundos', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		// Esta prueba mira el arranque manual: fija el modo que asume.
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([ejercicioBase({ id: 'ej-plancha', nombre: 'Plancha', medido_en: 'segundos' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-plancha', series: 1, reps_objetivo: 30, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.removeItem('modo-sesion');
	});

	it('al pulsar Iniciar, el foco queda en el mismo botón, que pasa a Omitir preparación', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.sostenerEmpezar,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		const focoAntes = document.activeElement;
		boton.click();
		flushSync();

		const omitir = Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === M.sesion.botonOmitirPreparacion,
		);
		expect(omitir).toBeDefined();
		expect(document.activeElement).toBe(focoAntes);
	});
});

// La segunda confirmación del reporte de dolor ("Revisar mis zonas")
// corrige las zonas, no las acumula: si no, el registro de la serie
// contradice la razon del bloqueo. El cableado
// correcto es corregirDolor (no registrarDolor) con las zonas previas
// de ESE reporte. Este test rompe si la página vuelve a acumular.
describe('Segunda confirmacion de zonas de dolor', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.registrarDolorMock.mockReset();
		estadoMock.corregirDolorMock.mockReset();
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function checkboxZona(zona: string): HTMLInputElement {
		return document.querySelector(
			`input[name="zonas-dolor"][value="${zona}"]`,
		) as HTMLInputElement;
	}

	it('tras revisar y quitar una zona, la segunda confirmacion llama a corregirDolor con previas y confirmadas', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		// Deja que la suscripción entregue el perfil antes de interactuar:
		// manejarConfirmarZonas corta sin el.
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		const reportar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonReportarDolor);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		reportar.click();
		flushSync();

		// Primera confirmación: hombros. Acumula (registrarDolor).
		checkboxZona('hombros').click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();
		expect(estadoMock.registrarDolorMock).toHaveBeenCalledTimes(1);

		// Sin sustituto disponible el flujo va a DOLOR_POOL; "Revisar mis
		// zonas" reabre el selector con la selección previa.
		const revisar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonRevisarZonas);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		revisar.click();
		flushSync();

		// Quitar hombros, agregar codos.
		checkboxZona('hombros').click();
		checkboxZona('codos').click();
		flushSync();

		const confirmar2 = buscarBoton(M.sesion.botonConfirmar);
		confirmar2?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.corregirDolorMock).toHaveBeenCalledWith(
				['hombros'], ['codos'], expect.any(Number), false,
			);
		});
		// La segunda confirmación corrige, no vuelve a acumular.
		expect(estadoMock.registrarDolorMock).toHaveBeenCalledTimes(1);
	});

	it('la segunda confirmacion con otras zonas vuelve a anunciar el bloqueo sin sonido nuevo', async () => {
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.sonarMock.mockReset();
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		const reportar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonReportarDolor);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		reportar.click();
		flushSync();

		checkboxZona('hombros').click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
				'Ejercicio en pausa por dolor',
			);
		});
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('dolor-registrado');

		buscarBoton(M.sesion.botonRevisarZonas)?.click();
		flushSync();
		checkboxZona('hombros').click();
		checkboxZona('codos').click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(2);
		});
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenLastCalledWith(
			'Ejercicio en pausa por dolor',
		);
		expect(
			estadoMock.sonarMock.mock.calls.filter((c) => c[0] === 'dolor-registrado'),
		).toHaveLength(1);
	});
});

// Omitir un patrón anuncia que se saltó el ejercicio. El aviso va con
// demora: el foco cae en el ejercicio siguiente y el lector lo lee
// primero. El aviso lo da la frase de qué sigue.
describe('Omitir patron desde DOLOR_POOL', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.registrarDolorMock.mockReset();
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	it('al omitir el patron se anuncia "Patron omitido" con demora', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		// Deja que las suscripciones entreguen el perfil antes de interactuar.
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		const reportar = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonReportarDolor,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		reportar.click();
		flushSync();

		(document.querySelector('input[name="zonas-dolor"][value="hombros"]') as HTMLInputElement).click();
		flushSync();
		Array.from(document.body.querySelectorAll('button'))
			.find((el) => el.textContent?.trim() === M.sesion.botonConfirmar)
			?.click();
		flushSync();

		const omitir = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonOmitirPatron,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		omitir.click();
		flushSync();

		await vi.waitFor(() => expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			'Serie 1 de 2, 10 repeticiones. Series completadas en la sesión: 0 de 4.',
		), { timeout: 2500 });
	});
});

// Sugerencia de progresión: canal assertive para errores.
// La rama sin cambio (motor responde extremo) y la del catch deben anunciar
// por la región global; el párrafo no lleva role propio.
describe('Sugerencia de progresion: anuncio de error', () => {
	let instancia: ReturnType<typeof mount>;

	function crearRegion() {
		const live = document.createElement('div');
		live.id = 'live-assertive';
		live.setAttribute('role', 'alert');
		live.setAttribute('aria-live', 'assertive');
		document.body.appendChild(live);
		return live;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		crearRegion();
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarErrorMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.progresarMock.mockReset();
		estadoMock.guardarEstadoMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockReset();
		estadoMock.evaluarMock.mockReset();
		// usar implementación real con retardo para probar #live-assertive
		estadoMock.anunciarAssertiveMock.mockImplementation((msg: string) => {
			const region = document.getElementById('live-assertive');
			if (!region) return;
			region.textContent = '';
			setTimeout(() => { region.textContent = msg as string; }, 50);
		});
		estadoMock.anunciarErrorMock.mockImplementation((code: string) => {
			const region = document.getElementById('live-assertive');
			if (!region) return;
			const msg = mensajePara(code);
			region.textContent = '';
			setTimeout(() => { region.textContent = msg; }, 50);
		});
		estadoMock.guardarEstadoMock.mockResolvedValue(undefined);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', progresion_id: null }), ejercicioBase({ id: 'ej-b', progresion_id: 'ej-c' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
		estadoMock.cerrarResultado = {
			id: 'sesion-test-cierre',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [{ ejercicio_id: 'ej-a', series_planificadas: 1, series_completadas: 1, reps_planificadas: 10, reps_reales: [10], rir_declarado: [null], zonas_dolor_reportadas: [] }],
		};
		// una sugerencia disponible
		estadoMock.evaluarMock.mockReturnValue([{ ejercicio: { id: 'ej-a', nombre: 'Flexion', progresion_id: null } }]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		vi.useRealTimers();
	});

	async function llevarACierreConSugerencia(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find((el) => el.textContent?.trim() === M.sesion.botonSerieTerminada);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		boton.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.sugerenciaProgresionTitulo);
		});
	}

	it('progresion sin cambio: anuncia por assertive y muestra el texto sin role alert', async () => {
		vi.useFakeTimers();
		estadoMock.progresarMock.mockReturnValue({ tipo: 'extremo' });
		await llevarACierreConSugerencia();
		const botonSi = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.trim() === M.sesion.sugerenciaProgresionBotonSi) as HTMLButtonElement;
		expect(botonSi).toBeDefined();
		botonSi.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(60);
		flushSync();
		const region = document.getElementById('live-assertive') as HTMLElement;
		expect(region.textContent).toBe(M.sesion.sugerenciaProgresionError);
		const parrafo = Array.from(document.body.querySelectorAll('p')).find((p) => p.textContent === M.sesion.sugerenciaProgresionError) as HTMLElement;
		expect(parrafo).toBeDefined();
		expect(parrafo.getAttribute('role')).toBeNull();
	});

	it('fallo al guardar: anuncia el mensaje del codigo por assertive y sin role alert', async () => {
		vi.useFakeTimers();
		estadoMock.progresarMock.mockReturnValue({ tipo: 'cambio', destino: { id: 'ej-c', nombre: 'Fondo' }, estado_nuevo: { ejercicio_id: 'ej-c' } });
		estadoMock.cambiarVarianteActualMock.mockRejectedValue({ code: 'ERR-DB-WRITE' });
		await llevarACierreConSugerencia();
		const botonSi = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.trim() === M.sesion.sugerenciaProgresionBotonSi) as HTMLButtonElement;
		expect(botonSi).toBeDefined();
		botonSi.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(60);
		flushSync();
		const region = document.getElementById('live-assertive') as HTMLElement;
		expect(region.textContent).toBe(mensajePara('ERR-DB-WRITE'));
		const parrafo = Array.from(document.body.querySelectorAll('p')).find((p) => p.textContent === mensajePara('ERR-DB-WRITE')) as HTMLElement;
		expect(parrafo).toBeDefined();
		expect(parrafo.getAttribute('role')).toBeNull();
	});
});

// Terminar la sesión antes de su final.
describe('Terminar la sesion', () => {
	let instancia: ReturnType<typeof mount>;

	const BOTON = M.sesion.botonTerminarSesion;
	const TITULO = M.sesion.tituloTerminarSesion;
	const CON_SERIES = M.sesion.textoTerminarConSeries;
	const SIN_SERIES = M.sesion.textoTerminarSinSeries;
	const SI_TERMINAR = M.sesion.botonConfirmarTerminar;
	const SEGUIR = M.sesion.botonSeguirEntrenando;
	const DESCARTADA = M.sesion.anuncioSesionDescartada;

	function respaldoCon(sesion: SesionEnCurso): SesionEnCursoGuardada {
		return { id: 1, sesion, guardada_en: Date.now() };
	}

	function sesionConEjecutados(ejecutados: SesionEnCurso['ejecutados']): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 1,
			ejecutados,
			cancelada_por_dolor: false,
		};
	}

	function ejecutadoCon(series: number) {
		return {
			ejercicio_id: 'ej-a',
			series_planificadas: 3,
			series_completadas: series,
			reps_planificadas: 10,
			reps_reales: series > 0 ? [10] : [],
			rir_declarado: series > 0 ? [null] : [],
			zonas_dolor_reportadas: [],
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.gotoMock.mockReset();
		estadoMock.cerrarMock.mockReset();
		estadoMock.restaurarMock.mockReset();
		estadoMock.descartarMock.mockReset();
		estadoMock.cancelarMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.borrarSesionEnCursoMock.mockReset();
		estadoMock.borrarSesionEnCursoMock.mockResolvedValue(undefined);
		estadoMock.restaurarMock.mockImplementation((s: SesionEnCurso) => {
			estadoMock.sesionActual = s;
		});
		estadoMock.descartarMock.mockImplementation(() => {
			estadoMock.sesionActual = null;
		});
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		estadoMock.cerrarResultado = {
			id: 'sesion-test-terminar',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [],
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		estadoMock.restaurarMock.mockReset();
		estadoMock.descartarMock.mockReset();
	});

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function dialogo(): HTMLElement | null {
		return document.body.querySelector('[role="dialog"]');
	}

	async function montarEnEjercicio(conSeries: boolean): Promise<void> {
		estadoMock.sesionActual = sesionConEjecutados(conSeries ? [ejecutadoCon(1)] : []);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(BOTON)).toBeDefined();
		});
	}

	async function montarEnReanudar(conSeries: boolean): Promise<void> {
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(
			respaldoCon(sesionConEjecutados(conSeries ? [ejecutadoCon(1)] : [])),
		);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await Promise.resolve();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(BOTON)).toBeDefined();
		});
	}

	it('al tocar Terminar la sesión se abre un diálogo con el título del contrato', async () => {
		await montarEnEjercicio(true);
		buscarBoton(BOTON)?.click();
		flushSync();
		expect(dialogo()?.textContent).toContain(TITULO);
	});

	it('con una serie completada, confirmar lleva al resumen de cierre sin marcar cancelada_por_dolor', async () => {
		await montarEnEjercicio(true);
		buscarBoton(BOTON)?.click();
		flushSync();
		expect(dialogo()?.textContent).toContain(CON_SERIES);
		buscarBoton(SI_TERMINAR)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionTerminada);
		});
		expect(estadoMock.cerrarMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.cancelarMock).not.toHaveBeenCalled();
		expect(estadoMock.cerrarResultado.cancelada_por_dolor).toBe(false);
	});

	it('con cero series, confirmar no cierra ni guarda, anuncia y navega a la portada', async () => {
		await montarEnEjercicio(false);
		buscarBoton(BOTON)?.click();
		flushSync();
		expect(dialogo()?.textContent).toContain(SIN_SERIES);
		buscarBoton(SI_TERMINAR)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/');
		});
		expect(estadoMock.cerrarMock).not.toHaveBeenCalled();
		expect(estadoMock.descartarMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(DESCARTADA);
	});

	it('Seguir entrenando no cierra la sesión y el diálogo desaparece', async () => {
		await montarEnEjercicio(true);
		buscarBoton(BOTON)?.click();
		flushSync();
		expect(dialogo()).not.toBeNull();
		buscarBoton(SEGUIR)?.click();
		flushSync();
		expect(dialogo()).toBeNull();
		expect(estadoMock.cerrarMock).not.toHaveBeenCalled();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
	});

	it('con series en el respaldo, entrar restaura y confirmar cierra', async () => {
		await montarEnReanudar(true);
		buscarBoton(BOTON)?.click();
		flushSync();
		expect(dialogo()?.textContent).toContain(CON_SERIES);
		buscarBoton(SI_TERMINAR)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionTerminada);
		});
		expect(estadoMock.restaurarMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.cerrarMock).toHaveBeenCalledTimes(1);
	});
});

// Cierre con sugerencia de bajar (ALG-13): la sugerencia
// de bajar muestra sus textos propios, al aceptar aplica `retroceder`
// (no `progresar`) y al rechazar avanza sin guardar hasta el
// "Continuar" final. Espejo de la de subir.
describe('Sugerencias de cierre con bajar', () => {
	let instancia: ReturnType<typeof mount>;

	const EJ_DURO = { id: 'ej-duro', nombre: 'Fondo difícil', regresion_id: 'ej-facil' };
	const EJ_FACIL_SUBE = { id: 'ej-facil-sube', nombre: 'Flexión fácil', progresion_id: 'ej-dificil' };

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.progresarMock.mockReset();
		estadoMock.retrocederMock.mockReset();
		estadoMock.guardarEstadoMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockReset();
		estadoMock.evaluarMock.mockReset();
		estadoMock.guardarEstadoMock.mockResolvedValue(undefined);
		establecerCatalogo([
			ejercicioBase({ id: 'ej-duro', nombre: 'Fondo difícil', regresion_id: 'ej-facil' }),
			ejercicioBase({ id: 'ej-facil', nombre: 'Fondo fácil' }),
		]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [{ ejercicio_id: 'ej-duro', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
		estadoMock.cerrarResultado = {
			id: 'sesion-test-cierre-bajar',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [{ ejercicio_id: 'ej-duro', series_planificadas: 1, series_completadas: 1, reps_planificadas: 10, reps_reales: [7], rir_declarado: [1], zonas_dolor_reportadas: [] }],
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	async function llevarACierreCon(sugerencias: unknown[]): Promise<void> {
		estadoMock.evaluarMock.mockReturnValue(sugerencias);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		const boton = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonSerieTerminada);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		boton.click();
		flushSync();
	}

	it('la sugerencia de bajar muestra sus textos y se anuncia por la region polite', async () => {
		await llevarACierreCon([{ ejercicio: EJ_DURO, destino_id: 'ej-facil', sentido: 'bajar' }]);
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.sugerenciaRegresionTitulo);
		});
		expect(document.body.textContent).toContain(M.sesion.sugerenciaRegresionPregunta('Fondo difícil', 'Fondo fácil'));
		expect(buscarBoton(M.sesion.sugerenciaRegresionBotonSi)).toBeDefined();
		expect(buscarBoton(M.sesion.sugerenciaProgresionBotonNo)).toBeDefined();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			M.sesion.anuncioRegresion('Fondo difícil'),
		);
	});

	it('aceptar la sugerencia de bajar aplica retroceder y cambia la variante actual', async () => {
		estadoMock.retrocederMock.mockReturnValue({
			tipo: 'cambio',
			destino: { id: 'ej-facil', nombre: 'Fondo fácil' },
			estado_nuevo: { ejercicio_id: 'ej-facil' },
		});
		await llevarACierreCon([{ ejercicio: EJ_DURO, destino_id: 'ej-facil', sentido: 'bajar' }]);
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.sugerenciaRegresionBotonSi)).toBeDefined();
		});
		buscarBoton(M.sesion.sugerenciaRegresionBotonSi)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.cambiarVarianteActualMock).toHaveBeenCalledWith({ ejercicio_id: 'ej-facil' });
		});
		expect(estadoMock.retrocederMock).toHaveBeenCalledTimes(1);
		expect((estadoMock.retrocederMock.mock.calls[0] as unknown[])[0]).toEqual(EJ_DURO);
		expect(estadoMock.progresarMock).not.toHaveBeenCalled();
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
				M.sesion.anuncioProgresionAplicada('Fondo fácil'),
			);
		});
	});

	it('rechazar pasa a la sugerencia siguiente sin guardar y en la ultima deja el Continuar', async () => {
		await llevarACierreCon([
			{ ejercicio: EJ_DURO, destino_id: 'ej-facil', sentido: 'bajar' },
			{ ejercicio: EJ_FACIL_SUBE, destino_id: 'ej-dificil', sentido: 'subir' },
		]);
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.sugerenciaRegresionTitulo);
		});
		buscarBoton(M.sesion.sugerenciaProgresionBotonNo)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.sugerenciaProgresionTitulo);
		});
		expect(estadoMock.guardarEstadoMock).not.toHaveBeenCalled();
		buscarBoton(M.sesion.sugerenciaProgresionBotonNo)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined();
		});
		expect(estadoMock.guardarEstadoMock).not.toHaveBeenCalled();
	});
});
// Rótulo en DESCANSO: en descanso normal dice "Descanso"; al tocar
// "Corregir cantidad" pasa a "Corregir cantidad" (M.sesion.corregirTitulo).
describe('Rótulo al corregir en DESCANSO', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	// El h1 dice dónde estás: en descanso es Descanso, al corregir
	// es Corregir cantidad.
	function rotulo(): string {
		return document.body.querySelector('h1')?.textContent?.trim() ?? '';
	}

	// Sin chequeo, cerrar la serie va directo a DESCANSO (POST_SERIE solo
	// sale con la pregunta de esfuerzo).
	async function llegarADescanso(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		const serie = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonSerieTerminada);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		serie.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
	}

	it('en descanso el rótulo dice Descanso', async () => {
		await llegarADescanso();
		expect(rotulo()).toBe(M.sesion.descansoTitulo);
	});

	it('al tocar Corregir cantidad el rótulo dice Corregir cantidad', async () => {
		await llegarADescanso();
		buscarBoton(M.sesion.botonAjustarReps)?.click();
		flushSync();
		expect(rotulo()).toBe(M.sesion.corregirTitulo);
	});

	it('debajo del tiempo dice que viene despues: ejercicio y serie', async () => {
		await llegarADescanso();
		// Los índices ya apuntan a la serie que viene: tras la primera,
		// la que sigue es la serie 2 de 2.
		expect(document.body.textContent).toContain('Después: Ejercicio de prueba, serie 2 de 2');
	});

	it('+30 segundos suma 30 al restante y lo anuncia', async () => {
		await llegarADescanso();
		buscarBoton(M.sesion.botonSumarDescanso)?.click();
		flushSync();
		expect(document.body.textContent).toContain('1:30');
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('Descanso: 1 minuto 30 segundos');
	});
});

// El h1 dice dónde estás: nombre del ejercicio, Descanso, Reportar
// dolor o Corregir cantidad. El progreso sigue debajo como siempre.
describe('h1 de fase en /sesion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		// Estas pruebas miran el h1 sin piloto: fijan el modo que asumen.
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.removeItem('modo-sesion');
	});

	function h1(): string {
		return document.body.querySelector('h1')?.textContent?.trim() ?? '';
	}

	it('en ejercicio el h1 es el nombre del ejercicio y el foco cae ahi', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(h1()).toBe('Sentadilla de prueba');
		});
		expect(document.activeElement).toBe(document.body.querySelector('h1'));
		expect(document.body.textContent).toContain(M.sesion.progresoEjercicio(1, 1));
		expect(document.body.textContent).toContain('serie 1 de 2');
	});

	it('el párrafo de la serie se lee en una frase con serie en minúscula', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			const parrafo = Array.from(document.body.querySelectorAll('p')).find(
				(p) => p.textContent?.includes('Ejercicio 1 de 1')
			);
			expect(parrafo?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Ejercicio 1 de 1, serie 1 de 2.');
		});
	});

	it('al reportar dolor el h1 es Reportar dolor', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonReportarDolor,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		boton.click();
		flushSync();

		await vi.waitFor(() => {
			expect(h1()).toBe(M.sesion.botonReportarDolor);
		});
		expect(document.activeElement).toBe(document.body.querySelector('h1'));
	});
});

// Los tres botones del reporte de dolor tienen que estar cableados a
// sus manejadores: sin ese cableado la pantalla se ve igual pero no
// hace nada al pulsarlos. Cada prueba rompe si su callback pasa a
// () => {} en +page.svelte.
describe('Botones del reporte de dolor', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.registrarDolorMock.mockReset();
		estadoMock.corregirDolorMock.mockReset();
		estadoMock.sustituirMock.mockReset();
		estadoMock.cancelarMock.mockReset();
		estadoMock.cerrarMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		// El cierre pide la vista previa, que usa el generador mockeado:
		// valor propio para no depender del orden de los describes.
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [], patrones_fuera_del_plan: [] });
		estadoMock.cerrarResultado = {} as SesionCompletada;
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	async function abrirReporte(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
		const reportar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonReportarDolor);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		reportar.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda);
		});
	}

	async function confirmarZona(zona: string): Promise<void> {
		(document.querySelector(`input[name="zonas-dolor"][value="${zona}"]`) as HTMLInputElement).click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();
	}

	it('con sustituto propuesto, Continuar con el cambio sustituye, anuncia y vuelve al ejercicio', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Ej A', patron: 'PUSH_H', zonas_involucradas: ['hombros', 'codos'] }),
			ejercicioBase({ id: 'ej-b', nombre: 'Ej B', patron: 'PUSH_H', zonas_involucradas: ['cuello'] }),
		]);
		await abrirReporte();
		await confirmarZona('hombros');

		const continuar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonContinuarCambio);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		continuar.click();
		flushSync();

		expect(estadoMock.sustituirMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.sustituirMock).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'ej-b' }),
			expect.any(Array),
			'hipertrofia',
			expect.any(Number),
		);
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
				'Serie 1 de 2, 10 repeticiones. Series completadas en la sesión: 0 de 2.',
			);
		}, { timeout: 2500 });
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonReportarDolor)).toBeDefined();
			expect(document.body.textContent).not.toContain(M.sesion.dolorZonasLeyenda);
		});
	});

	it('en elegir zonas abierto desde el ejercicio, Cancelar vuelve al ejercicio sin registrar dolor', async () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		await abrirReporte();

		buscarBoton(M.sesion.botonCancelar)?.click();
		flushSync();

		expect(estadoMock.registrarDolorMock).not.toHaveBeenCalled();
		expect(estadoMock.corregirDolorMock).not.toHaveBeenCalled();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonReportarDolor)).toBeDefined();
			expect(document.body.textContent).not.toContain(M.sesion.dolorZonasLeyenda);
		});
	});

	it('Interrumpir la sesión llama a cancelar y lleva al cierre', async () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-a' })]);
		estadoMock.cerrarResultado = {
			id: 'sesion-test-interrumpir',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: true,
			ejercicios: [],
		};
		await abrirReporte();
		await confirmarZona('hombros');

		const interrumpir = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonInterrumpirSesion);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		interrumpir.click();
		flushSync();

		expect(estadoMock.cancelarMock).toHaveBeenCalledTimes(1);
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCancelada);
		});
	});
});

// El perfil completo llega a la búsqueda del sustituto y su objetivo a la
// sustitución. Sin este cableado el motor no puede descartar las zonas
// declaradas ni limitar la cantidad.
describe('Datos del perfil en el reporte de dolor', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({
			zonas_dolor_preexistente: ['rodillas'],
			objetivo: 'fuerza',
		});
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.registrarDolorMock.mockReset();
		estadoMock.sustituirMock.mockReset();
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
		reporteMock.buscar.mockClear();
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Ej A', patron: 'PUSH_H', zonas_involucradas: ['hombros'] }),
			ejercicioBase({ id: 'ej-b', nombre: 'Ej B', patron: 'PUSH_H', zonas_involucradas: ['cuello'] }),
		]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	it('las zonas declaradas llegan a la busqueda y el objetivo a la sustitucion', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		const reportar = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonReportarDolor,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		reportar.click();
		flushSync();
		(document.querySelector('input[name="zonas-dolor"][value="hombros"]') as HTMLInputElement).click();
		flushSync();
		Array.from(document.body.querySelectorAll('button'))
			.find((el) => el.textContent?.trim() === M.sesion.botonConfirmar)
			?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(reporteMock.buscar).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'ej-a' }),
				['hombros'],
				expect.any(Array),
				expect.objectContaining({
					zonas_dolor_preexistente: ['rodillas'],
					objetivo: 'fuerza',
				}),
				expect.any(Array),
			);
		});

		const continuar = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => el.textContent?.trim() === M.sesion.botonContinuarCambio,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		continuar.click();
		flushSync();

		expect(estadoMock.sustituirMock).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'ej-b' }),
			expect.any(Array),
			'fuerza',
			expect.any(Number),
		);
	});
});

// Cableado con EjercicioSesion y PostSerieSesion: la página delega el
// marcado pero conserva la máquina y el registro. Cada prueba rompe si
// su conexión (callback o bind) pasa a noop o a unidireccional.
describe('Cableado con los componentes de ejercicio y post-serie', () => {
	let instancia: ReturnType<typeof mount>;

	function sesionDe(plan: SesionEnCurso['plan']): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan,
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	}

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.completarSerieMock.mockReset();
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
		// Estas pruebas miran el cableado manual: fijan el modo que asumen.
		localStorage.setItem('modo-sesion', 'manual');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.removeItem('modo-sesion');
	});

	// Sesión de chequeo (pregunta de esfuerzo en la última serie de cada
	// ejercicio): el historial trae una sesión real de la semana pasada.
	// La suscripción entrega el historial en diferido: sin la espera, la
	// serie cierra sin pregunta y no se llega a POST_SERIE.
	async function montarEnChequeo(plan: SesionEnCurso['plan']): Promise<void> {
		const ahora = Date.now();
		estadoMock.obtenerHistorialMock.mockResolvedValue([
			{
				id: 'sesion-semana-pasada',
				fecha: ahora - 8 * 24 * 60 * 60 * 1000,
				tipo: 'FULL_BODY',
				duracion_minutos: 30,
				cancelada_por_dolor: false,
				ejercicios: [],
			},
		]);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = sesionDe(plan);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
	}

	async function llegarAPostSerie(): Promise<void> {
		const serie = await vi.waitFor(() => {
			const boton = buscarBoton(M.sesion.botonSerieTerminada);
			expect(boton).toBeDefined();
			return boton as HTMLButtonElement;
		});
		serie.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined();
		});
	}

	function elegirEsfuerzo(valor: string): void {
		(document.querySelector(`input[name^="esfuerzo-"][value="${valor}"]`) as HTMLInputElement).click();
		flushSync();
	}

	it('sostén: Iniciar da la cuenta de arranque y al terminar registra los segundos y avanza', async () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-plancha', nombre: 'Plancha', medido_en: 'segundos' })]);
		estadoMock.sesionActual = sesionDe([
			{ ejercicio_id: 'ej-plancha', series: 2, reps_objetivo: 2, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		const empezar = await vi.waitFor(() => {
			const boton = buscarBoton(M.sesion.sostenerEmpezar);
			expect(boton).toBeDefined();
			return boton as HTMLButtonElement;
		});
		empezar.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonOmitirPreparacion)).toBeDefined();
		await vi.waitFor(
			() => {
				expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(2, null, expect.any(Number));
			},
			{ timeout: 8000 },
		);
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
	});

	it('corregir la cantidad y continuar registra la cantidad corregida', async () => {
		await montarEnChequeo([
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		await llegarAPostSerie();
		buscarBoton(M.sesion.botonAjustarReps)?.click();
		flushSync();
		const mas = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === '+',
		) as HTMLButtonElement;
		expect(mas).toBeDefined();
		mas.click();
		flushSync();
		elegirEsfuerzo('3');
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(11, 3, expect.any(Number));
	});

	it('elegir esfuerzo y continuar registra ese esfuerzo', async () => {
		await montarEnChequeo([
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		await llegarAPostSerie();
		elegirEsfuerzo('3');
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(10, 3, expect.any(Number));
		expect(document.body.textContent).not.toContain(M.sesion.errorPostSerieSinEsfuerzo);
	});

	it('continuar sin esfuerzo muestra el error y no registra', async () => {
		await montarEnChequeo([
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		await llegarAPostSerie();
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();
		expect(document.body.textContent).toContain(M.sesion.errorPostSerieSinEsfuerzo);
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
	});

	it('volver al ejercicio regresa a la fase de ejercicio', async () => {
		await montarEnChequeo([
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		await llegarAPostSerie();
		buscarBoton(M.sesion.botonVolverAlEjercicio)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
		expect(buscarBoton(M.sesion.botonContinuar)).toBeUndefined();
	});

	it('continuar con esfuerzo elegido avanza a la fase de ejercicio', async () => {
		await montarEnChequeo([
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 60 },
		]);
		await llegarAPostSerie();
		elegirEsfuerzo('1');
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(10, 1, expect.any(Number));
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
	});
});

// Continuar desde POST_SERIE avanza un solo ejercicio: el anuncio nombra
// el segundo como siguiente. Si el avance corriera dos veces, la sesión
// saltaría al tercero y el anuncio lo nombraría a él.
describe('Continuar desde POST_SERIE avanza un ejercicio', () => {
	let instancia: ReturnType<typeof mount>;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([
			{
				id: 'sesion-semana-pasada',
				fecha: Date.now() - 8 * 24 * 60 * 60 * 1000,
				tipo: 'FULL_BODY',
				duracion_minutos: 30,
				cancelada_por_dolor: false,
				ejercicios: [],
			},
		]);
		estadoMock.siguienteEjercicioMock.mockReset();
		estadoMock.siguienteEjercicioMock.mockImplementation(() => {
			if (estadoMock.sesionActual) estadoMock.sesionActual.indice_ejercicio += 1;
		});
		estadoMock.anunciarPoliteMock.mockReset();
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla', patron: 'SQUAT' }),
			ejercicioBase({ id: 'ej-b', nombre: 'Fondo', patron: 'PULL_H' }),
			ejercicioBase({ id: 'ej-c', nombre: 'Remo', patron: 'PULL_V' }),
		]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-c', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		estadoMock.siguienteEjercicioMock.mockReset();
		establecerCatalogo([]);
	});

	it('elegir esfuerzo y continuar avanza una vez y anuncia el segundo ejercicio', async () => {
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000);
		vi.useRealTimers();
		flushSync();
		// El reloj del toque tardío es real en este tramo.
		await new Promise((r) => setTimeout(r, 800));

		const serie = await vi.waitFor(() => {
			const boton = buscarBoton(M.sesion.botonSerieTerminada);
			expect(boton).toBeDefined();
			return boton as HTMLButtonElement;
		});
		serie.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined();
		});
		(document.querySelector('input[name^="esfuerzo-"][value="3"]') as HTMLInputElement).click();
		flushSync();
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();

		// Los índices los mueve completarSerie; el descanso se omite para
		// pasar al ejercicio que sigue.
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			'Fondo, 1 serie de 10. Se inicia en 15 segundos.',
		);
	});
});

// Vibración al empezar: la sesión nueva vibra `inicio` una vez al
// presentar el primer ejercicio, antes de la primera serie; retomar una
// guardada vibra una sola vez (no dos). Sin esta llamada la pantalla se
// ve igual pero el primer ejercicio arranca en silencio.
describe('Vibración al empezar la sesión', () => {
	let instancia: ReturnType<typeof mount>;

	function sesionCon(plan: SesionEnCurso['plan']): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan,
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	}

	function inicios(): unknown[][] {
		return estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'inicio');
	}

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.vibrarMock.mockReset();
		estadoMock.sonarMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.completarSerieMock.mockReset();
		estadoMock.restaurarMock.mockReset();
		estadoMock.restaurarMock.mockImplementation((s: SesionEnCurso) => {
			estadoMock.sesionActual = s;
		});
		// comenzar deja la sesión en el store: la guarda de creación solo
		// pasa una vez, como en la aplicación real.
		estadoMock.comenzarMock.mockReset();
		estadoMock.comenzarMock.mockImplementation(
			(plan: SesionEnCurso['plan'], tipo: SesionEnCurso['tipo'], ahora: number) => {
				estadoMock.sesionActual = { ...sesionCon(plan), tipo, fecha_inicio: ahora };
			},
		);
		estadoMock.generarSesionMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		estadoMock.comenzarMock.mockReset();
		estadoMock.restaurarMock.mockReset();
		establecerCatalogo([]);
	});

	it('sesión nueva: vibra inicio una vez antes de la primera serie', async () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-nuevo', nombre: 'Sentadilla nueva' })]);
		estadoMock.generarSesionMock.mockReturnValue({
			plan: [
				{ ejercicio_id: 'ej-nuevo', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			patrones_sin_pool: [],
		});
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.comenzarMock).toHaveBeenCalledTimes(1);
		});
		await vi.waitFor(() => {
			expect(inicios()).toHaveLength(1);
		});
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
	});

	it('retomar guardada: vibra inicio una sola vez', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([ejercicioBase({ id: 'ej-guardado', nombre: 'Fondo guardado' })]);
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue({
			id: 1,
			sesion: sesionCon([
				{ ejercicio_id: 'ej-guardado', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			]),
			guardada_en: Date.now(),
		});
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await Promise.resolve();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
		expect(estadoMock.restaurarMock).toHaveBeenCalledTimes(1);
		expect(inicios()).toHaveLength(1);
		expect(estadoMock.comenzarMock).not.toHaveBeenCalled();
	});
});

describe('Tipo de la sesión generada en /sesion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4 });
		estadoMock.sesionActual = null;
		estadoMock.comenzarMock.mockReset();
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({
			plan: [
				{ ejercicio_id: 'ej-tipo', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			patrones_sin_pool: [],
			patrones_fuera_del_plan: [],
			decisiones: [],
		});
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([
			sesionBase({ id: 'reciente', fecha: 3000, tipo: 'UPPER' }),
			sesionBase({ id: 'antigua', fecha: 1000, tipo: 'LOWER' }),
		]);
		establecerCatalogo([ejercicioBase({ id: 'ej-tipo', nombre: 'Sentadilla de prueba' })]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	it('sigue a la sesión más reciente del historial', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.comenzarMock).toHaveBeenCalled();
		});
		expect(estadoMock.comenzarMock.mock.calls[0]![1]).toBe('LOWER');
	});
});
