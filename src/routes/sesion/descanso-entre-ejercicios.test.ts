// @vitest-environment jsdom
// Prueba el descanso que se abre al cerrar la última serie de un ejercicio
// cuando el siguiente trabaja el mismo grupo: lo que se ve y se oye, el
// índice guardado y lo que sigue igual entre series del mismo ejercicio.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { siguienteSubvista } from '$lib/sesion/fases';
import { formarBloques } from '$lib/motor/bloques';
import { crearEstadoInicial } from '$lib/motor/cierre';
import { registrarZonasDolor, corregirZonasDolor } from '$lib/motor/dolor';
import { aplicarSerieCompletada, corregirUltimaSerie, pasarSiguienteEjercicio, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import type { EjercicioEjecutado, EjercicioPlanificado, SesionCompletada, SesionEnCurso, Zona } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	vibrarMock: vi.fn(),
	comenzarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	corregirUltimaSerieMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	registrarDolorMock: vi.fn(),
	corregirDolorMock: vi.fn(),
	buscarSustitutoMock: vi.fn(),
	sustituirMock: vi.fn(),
	bloquearEjercicioMock: vi.fn(),
	ampliarBloqueoMock: vi.fn(),
	sustitutoReporte: null as unknown,
	obtenerSesionEnCursoMock: vi.fn(),
	borrarSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	cerrarMock: vi.fn(),
	cerrarResultado: {} as SesionCompletada,
	generarSesionMock: vi.fn(),
	evaluarMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonarMock(...a),
	precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {},
	reproducirFondo: () => {},
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => estadoMock.vibrarMock(...a) }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: (...a: unknown[]) => estadoMock.anunciarErrorMock(...a) }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: (...a: unknown[]) => estadoMock.bloquearEjercicioMock(...a),
	ampliarBloqueo: (...a: unknown[]) => estadoMock.ampliarBloqueoMock(...a),
	guardarEstado: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({ progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }) }));
vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: (...a: unknown[]) => estadoMock.evaluarMock(...a),
	evaluarSugerenciasDeCierre: (...a: unknown[]) => estadoMock.evaluarMock(...a),
}));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorialMock(...a),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...a),
	borrarSesionEnCurso: (...a: unknown[]) => estadoMock.borrarSesionEnCursoMock(...a),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...a: unknown[]) => estadoMock.comenzarMock(...a),
	restaurar: (s: SesionEnCurso) => { estadoMock.sesionActual = s; },
	completarSerie: (reps: number, rir: number | null, ahora: number) => {
		estadoMock.completarSerieMock(reps, rir, ahora);
		aplicarAlStore((s) => aplicarSerieCompletada(s, reps, rir, ahora));
	},
	corregirUltimaSerie: (reps: number, ahora: number) => {
		estadoMock.corregirUltimaSerieMock(reps, ahora);
		aplicarAlStore((s) => corregirUltimaSerie(s, reps, ahora));
	},
	siguienteEjercicio: (ahora: number) => {
		estadoMock.siguienteEjercicioMock(ahora);
		aplicarAlStore((s) => pasarSiguienteEjercicio(s, ahora));
	},
	omitirEjercicio: (ahora: number) => {
		estadoMock.siguienteEjercicioMock(ahora);
		aplicarAlStore((s) => omitirEjercicioMotor(s, ahora));
	},
	registrarDolor: (zonas: Zona[], ahora: number, desdeDescanso = false) => {
		estadoMock.registrarDolorMock(zonas, ahora, desdeDescanso);
		aplicarAlStore((s) => registrarZonasDolor(s, zonas, desdeDescanso));
	},
	corregirDolor: (previas: Zona[], zonas: Zona[], ahora: number, desdeDescanso = false) => {
		estadoMock.corregirDolorMock(previas, zonas, ahora, desdeDescanso);
		aplicarAlStore((s) => corregirZonasDolor(s, previas, zonas, desdeDescanso));
	},
	sustituir: (...a: unknown[]) => estadoMock.sustituirMock(...a),
	cancelar: () => {},
	descartar: () => { estadoMock.sesionActual = null; },
	cerrar: (...a: unknown[]) => {
		estadoMock.cerrarMock(...a);
		return Promise.resolve(estadoMock.cerrarResultado);
	},
}));
vi.mock('$lib/sesion/reporte-dolor', async () => {
	const real = await vi.importActual<typeof import('$lib/sesion/reporte-dolor')>(
		'$lib/sesion/reporte-dolor',
	);
	return {
		...real,
		buscarSustitutoDelReporte: async (...a: unknown[]) => {
			estadoMock.buscarSustitutoMock(...a);
			const resultado = await real.buscarSustitutoDelReporte(
				...(a as Parameters<typeof real.buscarSustitutoDelReporte>),
			);
			return { ...resultado, sustituto: estadoMock.sustitutoReporte };
		},
	};
});
vi.mock('$lib/motor/generador', () => ({ generarSesion: (...a: unknown[]) => estadoMock.generarSesionMock(...a) }));

function aplicarAlStore(fn: (s: SesionEnCurso) => SesionEnCurso): void {
	const actual = estadoMock.sesionActual;
	if (actual) Object.assign(actual, fn(actual));
}

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('Descanso entre ejercicios del mismo grupo', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let modoMontado: 'manual' | 'automatico' = 'manual';

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === texto,
		);
	}

	function pulsar(texto: string): void {
		const boton = buscarBoton(texto);
		expect(boton).toBeDefined();
		boton?.click();
		flushSync();
	}

	function plan(): SesionEnCurso['plan'] {
		return [
			{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 75 },
			{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 12, rir_objetivo: 2, descanso_segundos: 30 },
		];
	}

	function planPareja(): SesionEnCurso['plan'] {
		return [
			{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
			{ ejercicio_id: 'ej-c', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
		];
	}

	function planDosParejas(): SesionEnCurso['plan'] {
		return [
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
			{ ejercicio_id: 'ej-c', series: 1, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
			{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 12, rir_objetivo: 2, descanso_segundos: 90, bloque: 1, transicion_segundos: 30 },
			{ ejercicio_id: 'ej-d', series: 1, reps_objetivo: 6, rir_objetivo: 2, descanso_segundos: 90, bloque: 1, transicion_segundos: 30 },
		];
	}

	function sesion(planElegido = plan(), ejecutados: EjercicioEjecutado[] = []): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: 1_700_000_000_000,
			plan: planElegido,
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados,
			cancelada_por_dolor: false,
		};
	}

	async function montar(modo: 'manual' | 'automatico', s: SesionEnCurso): Promise<void> {
		if (instancia) { unmount(instancia); instancia = undefined; }
		localStorage.setItem('modo-sesion', modo);
		modoMontado = modo;
		estadoMock.sesionActual = s;
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
		if (modo === 'automatico') {
			await avanzar(15_000);
			await new Promise((r) => setTimeout(r, 800));
		}
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined());
	}

	async function pasarSerie(): Promise<void> {
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonSaltarDescanso);
		await avanzar(6_000);
		if (modoMontado === 'automatico') await new Promise((r) => setTimeout(r, 800));
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined());
	}

	async function llegarAlDescanso(): Promise<void> {
		await pasarSerie();
		await pasarSerie();
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
	}

	function dichos(): string[] {
		return estadoMock.anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	async function montarConChequeo(s: SesionEnCurso): Promise<void> {
		estadoMock.obtenerHistorialMock.mockResolvedValue([{
			id: 'semana-anterior',
			fecha: 1_600_000_000_000,
			tipo: 'FULL_BODY', duracion_minutos: 30,
			cancelada_por_dolor: false, ejercicios: [],
		}]);
		await montar('manual', s);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		for (const mock of [
			estadoMock.gotoMock, estadoMock.sonarMock, estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock, estadoMock.vibrarMock, estadoMock.completarSerieMock,
			estadoMock.corregirUltimaSerieMock, estadoMock.siguienteEjercicioMock,
			estadoMock.registrarDolorMock, estadoMock.corregirDolorMock,
			estadoMock.buscarSustitutoMock,
			estadoMock.bloquearEjercicioMock, estadoMock.ampliarBloqueoMock, estadoMock.cerrarMock,
		]) mock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.borrarSesionEnCursoMock.mockResolvedValue(undefined);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.sustitutoReporte = null;
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
		estadoMock.evaluarMock.mockReset();
		estadoMock.evaluarMock.mockReturnValue([]);
		estadoMock.cerrarResultado = {
			id: 'sesion-descanso-entre-ejercicios',
			fecha: Date.now(), tipo: 'FULL_BODY', duracion_minutos: 5,
			cancelada_por_dolor: false, ejercicios: [],
		};
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla', patron: 'SQUAT', zonas_involucradas: ['rodillas'] }),
			ejercicioBase({ id: 'ej-b', nombre: 'Puente de glúteos', patron: 'HINGE', zonas_involucradas: ['lumbar'] }),
			ejercicioBase({ id: 'ej-c', nombre: 'Remo', patron: 'PULL_H', zonas_involucradas: ['hombros'] }),
			ejercicioBase({ id: 'ej-d', nombre: 'Fondo', patron: 'PUSH_H', zonas_involucradas: ['hombros'] }),
		]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		localStorage.removeItem('modo-sesion');
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	it('P1: la última serie con el mismo grupo descansa con los segundos del ejercicio que terminó', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();

		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(estadoMock.sesionActual?.indice_serie).toBe(0);
		expect(document.body.textContent).toContain('1:15');
		expect(document.body.textContent).toContain('Después: Puente de glúteos, serie 1 de 2');
	});

	it('P6: Corregir cantidad en ese descanso prellena y corrige la serie del ejercicio terminado', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();

		pulsar(M.sesion.botonAjustarReps);
		expect(document.querySelector('[data-valor]')?.textContent?.trim()).toBe('10');
		(document.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);
		expect(estadoMock.corregirUltimaSerieMock).toHaveBeenCalledWith(11, expect.any(Number));
		expect(estadoMock.sesionActual?.ejecutados[0].reps_reales).toEqual([10, 10, 11]);
		expect(estadoMock.sesionActual?.ejecutados).toHaveLength(1);
	});

	it('P7: reportar dolor desde ese descanso bloquea el ejercicio terminado y vuelve al descanso', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();

		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="rodillas"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);

		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.bloquearEjercicioMock).toHaveBeenCalledWith('ej-a', ['rodillas'], expect.any(Number));
		// El aviso va con demora de un segundo y espera su turno: el plazo
		// por omisión de waitFor coincide con esa demora y puede caducar antes.
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('Dolor registrado. Sigue el descanso.');
		expect(estadoMock.anunciarAssertiveMock).not.toHaveBeenCalledWith(M.sesion.anuncioEnPausaPorDolor);
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('dolor-registrado');
		expect(estadoMock.buscarSustitutoMock).not.toHaveBeenCalled();
	});

	it('P1: tras la pregunta de esfuerzo también descansa y el índice queda en el ejercicio que viene', async () => {
		const ultima = sesion(plan(), [{
			ejercicio_id: 'ej-a', series_planificadas: 3, series_completadas: 2,
			reps_planificadas: 10, reps_reales: [10, 10], rir_declarado: [null, null],
			zonas_dolor_reportadas: [],
		}]);
		ultima.indice_serie = 2;
		await montarConChequeo(ultima);
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined());
		(document.querySelector('#grupo-esfuerzo input[value="3"]') as HTMLElement).click();
		flushSync();
		pulsar(M.sesion.botonContinuar);

		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(document.body.textContent).toContain('Después: Puente de glúteos, serie 1 de 2');
	});

	it('P1: la última serie de la sesión sigue yendo al cierre', async () => {
		const planUnico: SesionEnCurso['plan'] = [plan()[0]];
		await montar('manual', sesion(planUnico));
		await pasarSerie();
		await pasarSerie();
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada));
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
	});

	it('P2: el aviso de entrada nombra lo que viene y por qué se descansa', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();

		expect(dichos()).toContain(
			'Serie 3 de 3 completada. Descansa 1 minuto 15 segundos. Después, Puente de glúteos, 2 series de 12 repeticiones. Trabaja los mismos músculos.',
		);
	});

	it('P3: a falta de veinte segundos se repite lo que viene', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();
		estadoMock.anunciarPoliteMock.mockClear();
		await avanzar(55_000);

		expect(dichos()).toContain(
			'Faltan 20 segundos. Después, Puente de glúteos, 2 series de 12 repeticiones.',
		);
	});

	it('un descanso de 30 s entre ejercicios dice lo que sigue solo al entrar', async () => {
		const corto: SesionEnCurso['plan'] = [
			{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 30 },
			{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 12, rir_objetivo: 2, descanso_segundos: 30 },
		];
		await montar('manual', sesion(corto));
		await llegarAlDescanso();
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		await avanzar(15_000);

		expect(dichos().filter((d) => d.includes('Después, Puente de glúteos'))).toHaveLength(1);
		expect(dichos().filter((d) => d.startsWith('Faltan 20 segundos.'))).toHaveLength(0);
	});

	it('P4: cumplido el descanso en automático la serie arranca con la señal de siempre', async () => {
		await montar('automatico', sesion());
		await llegarAlDescanso();
		const presentacionesAntes = dichos().filter((d) => d.includes('Se inicia')).length;
		await avanzar(75_000);

		expect(dichos()).toContain('¡Empieza!');
		expect(dichos().filter((d) => d.includes('Se inicia'))).toHaveLength(presentacionesAntes);
	});

	it('P4: al omitir en automático corre la preparación completa del ejercicio nuevo', async () => {
		await montar('automatico', sesion());
		await llegarAlDescanso();
		pulsar(M.sesion.botonSaltarDescanso);

		expect(buscarBoton(M.sesion.botonOmitirPreparacion)).toBeDefined();
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		expect(dichos()).toContain('Puente de glúteos, 2 series de 12. Se inicia en 15 segundos.');
	});

	it('P5: en manual, al terminar u omitir, se oye el aviso de cambio con las series hechas', async () => {
		const texto = 'Serie 1 de 2, 12 repeticiones. Series completadas en la sesión: 3 de 5.';
		await montar('manual', sesion());
		await llegarAlDescanso();
		pulsar(M.sesion.botonSaltarDescanso);
		await new Promise((r) => setTimeout(r, 1100));
		flushSync();
		expect(dichos()).toContain(texto);

		await montar('manual', sesion());
		await llegarAlDescanso();
		await avanzar(75_000);
		await new Promise((r) => setTimeout(r, 1100));
		flushSync();
		expect(dichos().filter((d) => d === texto).length).toBeGreaterThanOrEqual(2);
	});

	it('P7: si el que viene sí involucra la zona, se ofrece su cambio como siempre', async () => {
		estadoMock.sustitutoReporte = {
			...ejercicioBase({ id: 'ej-sust', nombre: 'Otro puente' }),
			regla: 'R-CAN-01',
		};
		await montar('manual', sesion());
		await llegarAlDescanso();
		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="lumbar"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);

		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonContinuarCambio)).toBeDefined());
		expect(document.body.textContent).toContain(M.sesion.dolorSustitutoTitulo('Puente de glúteos', 'Otro puente'));
	});

	it('P8: el repaso del ejercicio que viene va primero, abre su descripción y detiene la cuenta', async () => {
		await montar('manual', sesion());
		await llegarAlDescanso();
		const botones = Array.from(document.body.querySelectorAll('button')).map((b) => b.textContent?.trim());
		const indiceComoHacer = botones.indexOf(M.sesion.tituloComoHacer('Puente de glúteos'));
		expect(indiceComoHacer).toBeGreaterThanOrEqual(0);
		expect(indiceComoHacer).toBeLessThan(botones.indexOf(M.sesion.botonSumarDescanso));

		const botonComoHacer = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.sesion.tituloComoHacer('Puente de glúteos'),
		) as HTMLButtonElement;
		botonComoHacer.focus();
		botonComoHacer.click();
		flushSync();
		expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Ejecucion de prueba.');
		const antes = document.querySelector('p [aria-hidden="true"]')?.textContent?.trim();
		await avanzar(10_000);
		expect(document.querySelector('p [aria-hidden="true"]')?.textContent?.trim()).toBe(antes);

		pulsar('Volver');
		expect(document.activeElement).toBe(botonComoHacer);
		await avanzar(1_000);
		expect(document.querySelector('p [aria-hidden="true"]')?.textContent?.trim()).not.toBe(antes);
	});

	it('P9: al reanudar el respaldo del descanso entra al ejercicio que viene sin series hechas', async () => {
		if (instancia) { unmount(instancia); instancia = undefined; }
		const guardada = sesion(plan());
		guardada.indice_ejercicio = 1;
		guardada.indice_serie = 0;
		estadoMock.sesionActual = null;
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue({
			id: 1, sesion: guardada, guardada_en: Date.now(),
		});
		localStorage.setItem('modo-sesion', 'manual');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Puente de glúteos');
		expect(document.body.textContent).toContain('serie 1 de 2');
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
	});

	it('P10: una sesión guardada sin bloque sigue con las series de cada ejercicio', async () => {
		const planDistinto: SesionEnCurso['plan'] = [
			plan()[0],
			{ ejercicio_id: 'ej-c', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 30 },
		];
		await montar('manual', sesion(planDistinto));
		await pasarSerie();
		await pasarSerie();
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(estadoMock.sesionActual?.indice_serie).toBe(0);
		expect(document.body.textContent).toContain('Después: Remo, serie 1 de 2');
	});

	it('D1: la serie 1 con el siguiente del mismo grupo descansa entre series, sin cambiar de ejercicio', async () => {
		await montar('manual', sesion());
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();

		expect(estadoMock.siguienteEjercicioMock).not.toHaveBeenCalled();
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(0);
		expect(estadoMock.sesionActual?.ejecutados[0].series_completadas).toBe(1);
		expect(buscarBoton(M.sesion.tituloComoHacer('Puente de glúteos'))).toBeUndefined();
		expect(dichos()).toContain('Serie 1 de 3 completada. Descansa 1 minuto 15 segundos.');
		expect(dichos()).not.toContain('Trabaja los mismos músculos.');
	});

	it('D1: las tres series seguidas llegan al descanso entre ejercicios con las tres registradas', async () => {
		await montar('manual', sesion());
		await pasarSerie();
		await pasarSerie();
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());

		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(estadoMock.sesionActual?.ejecutados[0].reps_reales).toEqual([10, 10, 10]);
		expect(buscarBoton(M.sesion.tituloComoHacer('Puente de glúteos'))).toBeDefined();
	});

	it('D2: entre series, una zona que el ejercicio no involucra ofrece el cambio de siempre', async () => {
		estadoMock.sustitutoReporte = {
			...ejercicioBase({ id: 'ej-sust', nombre: 'Otro ejercicio' }),
			regla: 'R-CAN-01',
		};
		await montar('manual', sesion());
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="hombros"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);

		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonContinuarCambio)).toBeDefined());
		expect(estadoMock.buscarSustitutoMock).toHaveBeenCalled();
		expect(dichos()).not.toContain('Dolor registrado. Sigue el descanso.');
	});

	it('D2: entre series y sin sustituto se ofrece omitir, no volver al descanso', async () => {
		await montar('manual', sesion());
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="hombros"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);

		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonOmitirPatron)).toBeDefined());
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
		expect(dichos()).not.toContain('Dolor registrado. Sigue el descanso.');
	});

	it('el cierre tras la pregunta de esfuerzo no anuncia un resultado natural', async () => {
		const unico: SesionEnCurso['plan'] = [
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 75 },
		];
		estadoMock.obtenerHistorialMock.mockResolvedValue([{
			id: 'semana-anterior', fecha: 1_600_000_000_000, tipo: 'FULL_BODY',
			duracion_minutos: 30, cancelada_por_dolor: false, ejercicios: [],
		}]);
		await montar('automatico', sesion(unico));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined());
		(document.querySelector('#grupo-esfuerzo input[value="3"]') as HTMLElement).click();
		flushSync();
		pulsar(M.sesion.botonContinuar);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada));
		await new Promise((r) => setTimeout(r, 1700));
		flushSync();

		expect(dichos().some((d) => d.includes('¡Sesión completada!'))).toBe(false);
	});

	it('P8: en la pareja, la serie 1 descansa 30 s y dice el remo; la del remo vuelve con el objetivo', async () => {
		await montar('manual', sesion(planPareja()));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(1);
		expect(document.body.textContent).toContain('0:30');
		expect(document.body.textContent).toContain('Después: Remo, serie 1 de 2');
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		expect(dichos()).toContain(
			'Serie 1 de 2 completada. Descansa 30 segundos. Después, Remo, 2 series de 8 repeticiones.',
		);
		expect(dichos()).not.toContain('Trabaja los mismos músculos.');

		pulsar(M.sesion.botonSaltarDescanso);
		await vi.waitFor(() => expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Remo'));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(0);
		expect(estadoMock.sesionActual?.indice_serie).toBe(1);
		expect(document.body.textContent).toContain('1:30');
		expect(document.body.textContent).toContain('Después: Sentadilla, serie 2 de 2');
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();
		expect(dichos().some((d) => d.includes(
			'Después, Sentadilla, serie 2 de 2, 10 repeticiones.',
		))).toBe(true);
		expect(dichos().some((d) => d.includes('Trabaja los mismos músculos.'))).toBe(false);
		pulsar(M.sesion.botonSaltarDescanso);
		await vi.waitFor(() => expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Sentadilla'));
	});

	it('al pasar a la pareja siguiente se ve y se anuncia el descanso del objetivo', async () => {
		const catalogo = [
			ejercicioBase({ id: 'ej-a', patron: 'SQUAT' }),
			ejercicioBase({ id: 'ej-c', patron: 'PULL_H' }),
			ejercicioBase({ id: 'ej-b', patron: 'HINGE' }),
			ejercicioBase({ id: 'ej-d', patron: 'PUSH_H' }),
		];
		await montar('manual', sesion(formarBloques(planDosParejas(), 'fuerza', catalogo)));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonSaltarDescanso);
		await vi.waitFor(() => expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Remo'));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		await new Promise((r) => setTimeout(r, 1600));
		flushSync();

		expect(estadoMock.sesionActual?.indice_ejercicio).toBe(2);
		expect(document.body.textContent).toContain('1:30');
		expect(document.body.textContent).toContain('Después: Puente de glúteos, serie 1 de 1');
		expect(dichos()).toContain(
			'Serie 1 de 1 completada. Descansa 1 minuto 30 segundos. Después, Puente de glúteos, 1 serie de 12 repeticiones.',
		);
		expect(dichos()).not.toContain('Trabaja los mismos músculos.');
	});

	it('P5: corregir desde el descanso de transición corrige la serie recién hecha', async () => {
		await montar('manual', sesion(planPareja()));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());

		pulsar(M.sesion.botonAjustarReps);
		expect(document.querySelector('[data-valor]')?.textContent?.trim()).toBe('10');
		(document.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);
		expect(estadoMock.corregirUltimaSerieMock).toHaveBeenCalledWith(11, expect.any(Number));
		expect(estadoMock.sesionActual?.ejecutados[0].reps_reales).toEqual([11]);
		expect(estadoMock.sesionActual?.ejecutados.find((e) => e.ejercicio_id === 'ej-c')).toBeUndefined();
	});

	it('P5: el dolor desde el descanso de transición se atribuye al ejercicio recién hecho', async () => {
		await montar('manual', sesion(planPareja()));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="rodillas"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		expect(estadoMock.bloquearEjercicioMock).toHaveBeenCalledWith('ej-a', ['rodillas'], expect.any(Number));
	});

	it('P6: omitir el ejercicio en curso de una pareja sigue con el otro', async () => {
		estadoMock.sustitutoReporte = null;
		await montar('manual', sesion(planPareja()));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined());
		pulsar(M.sesion.botonReportarDolor);
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
		(document.querySelector('input[name="zonas-dolor"][value="hombros"]') as HTMLInputElement).click();
		flushSync();
		pulsar(M.sesion.botonConfirmar);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonOmitirPatron)).toBeDefined());
		pulsar(M.sesion.botonOmitirPatron);
		await vi.waitFor(() => expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Sentadilla'));
		expect(estadoMock.sesionActual?.omitidos).toEqual([1]);
		expect(estadoMock.sesionActual?.indice_serie).toBe(1);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
	});

	it('P10: reanudar a mitad de una pareja vuelve a la serie que viene', async () => {
		if (instancia) { unmount(instancia); instancia = undefined; }
		const guardada = sesion(planPareja());
		guardada.indice_ejercicio = 1;
		guardada.indice_serie = 0;
		guardada.ultima_serie = { indice_ejercicio: 0, indice_serie: 0 };
		guardada.descanso_pendiente = 'transicion';
		estadoMock.sesionActual = null;
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue({
			id: 1, sesion: guardada, guardada_en: Date.now(),
		});
		localStorage.setItem('modo-sesion', 'manual');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Remo');
		expect(document.body.textContent).toContain('serie 1 de 2');
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
	});
});

describe('La máquina de fases ante el nuevo descanso', () => {
	it('cualquier descanso pendiente va al descanso y sin él sigue al ejercicio', () => {
		const base = {
			tipo: 'cerrarSerie' as const,
			mostrarPreguntaEsfuerzo: false,
			esFinDeSesion: false,
		};
		expect(siguienteSubvista('EJERCICIO', { ...base, descanso: 'transicion' })).toEqual({
			tipo: 'ir-a', subvista: 'DESCANSO',
		});
		expect(siguienteSubvista('EJERCICIO', { ...base, descanso: 'vuelta' })).toEqual({
			tipo: 'ir-a', subvista: 'DESCANSO',
		});
		expect(siguienteSubvista('EJERCICIO', { ...base, descanso: 'ninguno' })).toEqual({
			tipo: 'ir-a', subvista: 'EJERCICIO',
		});
	});

	it('la pregunta de esfuerzo con descanso pendiente también va al descanso', () => {
		expect(siguienteSubvista('POST_SERIE', {
			tipo: 'continuarPostSerie', esFinDeSesion: false, descanso: 'transicion',
		})).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
	});

	it('un reporte del descanso sin zonas del siguiente devuelve al descanso', () => {
		expect(siguienteSubvista('DOLOR_ZONAS', {
			tipo: 'confirmarZonas', haySustituto: false, volverAlDescanso: true,
		})).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
	});
});

describe('El reporte de dolor desde el descanso en el motor', () => {
	const planDos: EjercicioPlanificado[] = [
		{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 75 },
		{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 12, rir_objetivo: 2, descanso_segundos: 30 },
	];

	function sesionEnDescanso(): SesionEnCurso {
		return aplicarSerieCompletada(crearEstadoInicial(planDos, 'FULL_BODY', AHORA), 10, 3, AHORA);
	}

	it('las zonas y su corrección van al ejercicio terminado, no al que viene', () => {
		const s0 = registrarZonasDolor(sesionEnDescanso(), ['rodillas', 'cadera'], true);
		const s1 = corregirZonasDolor(s0, ['rodillas', 'cadera'], ['rodillas'], true);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['rodillas']);
		expect(s1.ejecutados.find((e) => e.ejercicio_id === 'ej-b')).toBeUndefined();
	});

	it('sin el flag siguen dirigiéndose al ejercicio en curso, como antes', () => {
		const s1 = registrarZonasDolor(sesionEnDescanso(), ['rodillas']);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual([]);
		expect(s1.ejecutados[1].zonas_dolor_reportadas).toEqual(['rodillas']);
	});
});
