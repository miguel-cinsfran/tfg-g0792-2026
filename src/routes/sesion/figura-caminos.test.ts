// @vitest-environment jsdom
//
// Banco de página: la pantalla real de la sesión con su cableado y el reloj
// falso. Cada camino mira si cambia el dibujo de Kin durante la serie y si
// se queda quieto en pausa y en la cuenta de reanudar.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada } from '$lib/motor/serie';
import { piloto } from '$lib/sesion/cableado-piloto.svelte';
import { acompanante } from '$lib/sesion/acompanar';
import { esqueleto } from '$lib/figuras/esqueleto';
import { FIGURAS } from '$lib/figuras/figuras';
import type { SesionEnCurso } from '$lib/motor/schema';
import type { SesionEnCursoGuardada } from '$lib/db/db';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

const ID = 'ej-001-push-h-flexion-pared';
const ID_DOS = 'ej-002-push-h-flexion-inclinada';
const ID_TIEMPO = 'ej-070-core-plancha';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	obtenerSesionEnCurso: vi.fn(),
	obtenerHistorial: vi.fn(),
	siguienteEjercicio: vi.fn(),
	sonar: vi.fn(),
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	vibrar: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: () => {} }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPolite(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertive(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (...a: unknown[]) => estadoMock.anunciarPolite(...a),
	anunciarEnTurno: (...a: unknown[]) => estadoMock.anunciarPolite(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonar(...a),
	precargar: () => {},
	sonidosActivados: () => true,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/sonido/mesa', () => ({
	mesa: {
		encender: async () => {}, apagar: () => {}, dormir: () => {}, despertar: () => {},
		golpe: () => {}, cancelarGolpes: () => {},
		cargarCancion: async () => true, ponerCancion: () => true,
		segundoDeCancion: () => null, atenuarCancion: () => {}, quitarCancion: () => {},
	},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => estadoMock.vibrar(...a) }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({
	progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }),
}));
vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [], evaluarSugerenciasDeCierre: () => [],
}));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorial(...a),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCurso(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
	restaurar: (s: SesionEnCurso) => { estadoMock.sesionActual = s; },
	completarSerie: (...a: unknown[]) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, a[0] as number, a[1] as number | null, a[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...a: unknown[]) => estadoMock.siguienteEjercicio(...a),
	omitirEjercicio: () => {},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {}, cancelar: () => {}, descartar: () => {},
	cerrar: async () => ({
		id: 'cierre', fecha: Date.now(), tipo: 'FULL_BODY',
		duracion_minutos: 5, cancelada_por_dolor: false, ejercicios: [],
	}),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches, media: consulta, onchange: null,
		addListener: vi.fn(), removeListener: vi.fn(),
		addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
	};
}

function sesionCon(ids: string[], series = 2, repeticiones = 3, descanso = 10): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: ids.map((ejercicio_id) => ({
			ejercicio_id, series, reps_objetivo: repeticiones, rir_objetivo: 2,
			descanso_segundos: descanso,
		})),
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('los caminos de Kin durante la serie', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function boton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function figura(): SVGElement {
		const svg = Array.from(document.querySelectorAll('svg')).find(
			(n) => n.querySelector('path.tro'),
		);
		if (!svg) throw new Error('no hay figura en la pantalla');
		return svg;
	}

	function dibujo(): string {
		return Array.from(figura().querySelectorAll('path:not(.cinta)'))
			.map((p) => p.getAttribute('d') ?? '')
			.join('|');
	}

	function diagnostico(): string {
		const estado = piloto.obtenerEstado();
		const compas = acompanante.compasVisible();
		const estadoTexto = estado === null
			? 'null'
			: `${estado.accion}${estado.enPausa ? ' en pausa' : ''}`;
		const ritmo = estado === null || estado.enPausa
			? 'null'
			: estado.accion === 'ritmo' ? 'ritmo'
				: estado.accion === 'sostener' ? 'sostener' : 'null';
		const compasTexto = compas === null
			? 'null'
			: `cero ${compas.ceroMs} con ${compas.golpes.length} golpes`;
		return `ritmo=${ritmo}; estado=${estadoTexto}; compasVisible()=${compasTexto}`;
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	async function cambiaAlAvanzar(ms: number): Promise<boolean> {
		const antes = dibujo();
		await avanzar(ms);
		return dibujo() !== antes;
	}

	async function medirCiclo(id: string, ms: number): Promise<number> {
		const svg = figura();
		const f = FIGURAS[id]!;
		const mitad = (esqueleto(f, 0).cadera[1] + esqueleto(f, 1).cadera[1]) / 2;
		const altura = (): number => {
			const d = svg.querySelector('path.tro')?.getAttribute('d') ?? '';
			return Number((d.match(/-?\d+(?:\.\d+)?/g) ?? [])[1] ?? NaN);
		};
		const cruces: number[] = [];
		let anterior = altura();
		for (let t = 10; t <= ms; t += 10) {
			await avanzar(10);
			const actual = altura();
			if ((anterior - mitad) * (actual - mitad) < 0) cruces.push(t);
			anterior = actual;
		}
		return cruces.length >= 3 ? cruces[2]! - cruces[0]! : Infinity;
	}

	async function montar(s: SesionEnCurso | null, guardada?: SesionEnCurso): Promise<void> {
		estadoMock.sesionActual = s;
		if (guardada !== undefined) {
			const respaldo: SesionEnCursoGuardada = {
				id: 1, sesion: guardada, guardada_en: Date.now(),
			};
			estadoMock.obtenerSesionEnCurso.mockResolvedValue(respaldo);
		}
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await Promise.resolve();
		await avanzar(0);
	}

	async function desmontar(): Promise<void> {
		if (instancia) unmount(instancia);
		instancia = undefined;
		flushSync();
	}

	function ocultar(oculto: boolean): void {
		Object.defineProperty(document, 'hidden', {
			configurable: true, get: () => oculto,
		});
		document.dispatchEvent(new Event('visibilitychange'));
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		cuadrosEspaciados();
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '3');
		localStorage.setItem('sesion-preparacion-seg', '10');
		vi.stubGlobal('matchMedia', (consulta: string) => respuestaMedia(false, consulta));
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		for (const mock of [
			estadoMock.obtenerSesionEnCurso, estadoMock.obtenerHistorial,
			estadoMock.siguienteEjercicio, estadoMock.sonar, estadoMock.anunciarPolite,
			estadoMock.anunciarAssertive, estadoMock.vibrar,
		]) mock.mockReset();
		estadoMock.obtenerSesionEnCurso.mockResolvedValue(null);
		estadoMock.obtenerHistorial.mockResolvedValue([]);
		establecerCatalogo([
			ejercicioBase({ id: ID, nombre: 'Flexión en pared' }),
			ejercicioBase({ id: ID_DOS, nombre: 'Flexión inclinada' }),
			ejercicioBase({ id: ID_TIEMPO, nombre: 'Plancha', medido_en: 'segundos' }),
		]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		delete (document as { hidden?: boolean }).hidden;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('1. Automático por repeticiones, primera serie después de la preparación', async () => {
		await montar(sesionCon([ID], 2, 3));
		await avanzar(10_000);
		expect(piloto.obtenerEstado()?.accion).toBe('ritmo');
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('2. Automático por segundos, primera serie', async () => {
		await montar(sesionCon([ID_TIEMPO], 2, 30));
		await avanzar(11_000);
		expect(piloto.obtenerEstado()?.accion).toBe('sostener');
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('3. Manual por repeticiones, después de tocar la serie', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(500);
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('4. Manual por segundos, después de Iniciar', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		await montar(sesionCon([ID_TIEMPO], 2, 30));
		const iniciar = boton(M.sesion.sostenerEmpezar);
		expect(iniciar).toBeDefined();
		iniciar!.click();
		flushSync();
		await avanzar(6_000);
		expect(piloto.obtenerEstado()?.accion).toBe('sostener');
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('5. Pausa y reanudar en automático', async () => {
		await montar(sesionCon([ID], 2, 3));
		await avanzar(13_000);
		boton(M.sesion.botonPausar)!.click();
		flushSync();
		expect(await cambiaAlAvanzar(1000), `pausa: ${diagnostico()}`).toBe(false);
		const dibujoTodo = (): string => Array.from(figura().querySelectorAll('path'))
			.map((p) => p.getAttribute('d') ?? '')
			.join('|');
		const antes = dibujoTodo();
		await avanzar(500);
		expect(dibujoTodo(), `cintas al reposo: ${diagnostico()}`).toBe(antes);
		boton(M.sesion.botonReanudarPiloto)!.click();
		flushSync();
		await avanzar(1000);
		expect(await cambiaAlAvanzar(1000), `cuenta: ${diagnostico()}`).toBe(false);
		await avanzar(3_000);
		expect(await cambiaAlAvanzar(500), `serie: ${diagnostico()}`).toBe(true);
	});

	it('6. Volver de Cómo se hacer y reanudar', async () => {
		await montar(sesionCon([ID], 2, 3));
		await avanzar(13_000);
		boton(M.sesion.botonComoHacer)!.click();
		flushSync();
		const cerrar = document.querySelector(
			`[role="dialog"] button[aria-label="${M.modal.cerrar}"]`,
		) as HTMLButtonElement | null;
		expect(cerrar).not.toBeNull();
		cerrar!.click();
		flushSync();
		expect(piloto.obtenerEstado()?.enPausa).toBe(true);
		expect(await cambiaAlAvanzar(500), `diálogo: ${diagnostico()}`).toBe(false);
		boton(M.sesion.botonReanudarPiloto)!.click();
		flushSync();
		await avanzar(5_000);
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('7. Configuración: velocidad normal a rápida y volver', async () => {
		await montar(sesionCon([ID], 2, 3));
		await avanzar(13_000);
		await desmontar();
		localStorage.setItem('sesion-seg-por-rep', '2');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(11_000);
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
		const ciclo = await medirCiclo(ID, 4_000);
		expect(ciclo, diagnostico()).toBeGreaterThan(1_950);
		expect(ciclo, diagnostico()).toBeLessThan(2_050);
	});

	it('8. Configuración: modo automático a manual y volver', async () => {
		await montar(sesionCon([ID], 2, 3));
		await avanzar(13_000);
		await desmontar();
		localStorage.setItem('modo-sesion', 'manual');
		await montar(sesionCon([ID], 2, 3));
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
		const ciclo = await medirCiclo(ID, 5_000);
		expect(ciclo, diagnostico()).toBeGreaterThan(2_950);
		expect(ciclo, diagnostico()).toBeLessThan(3_050);
	});

	it('9. Descanso y ejercicio siguiente de una pareja', async () => {
		await montar(sesionCon([ID, ID_DOS], 1, 3, 10));
		await avanzar(20_000);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);
		await avanzar(11_000);
		expect(document.querySelector('h1')?.textContent).toBe('Flexión inclinada');
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('10. Descanso y ejercicio siguiente de un circuito', async () => {
		await montar(sesionCon([ID, ID_DOS, ID_TIEMPO], 1, 3, 10));
		await avanzar(20_000);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);
		await avanzar(11_000);
		expect(document.querySelector('h1')?.textContent).toBe('Flexión inclinada');
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('11. Reanudar una sesión guardada, como al volver a abrir la app', async () => {
		await montar(null, sesionCon([ID], 2, 3));
		await avanzar(11_000);
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('12. Descanso que termina con la app oculta, y volver', async () => {
		await montar(sesionCon([ID], 2, 3, 10));
		await avanzar(20_000);
		ocultar(true);
		await avanzar(11_000);
		expect(piloto.obtenerEstado()?.enPausa).toBe(true);
		expect(await cambiaAlAvanzar(500), `pausa: ${diagnostico()}`).toBe(false);
		ocultar(false);
		boton(M.sesion.botonReanudarPiloto)!.click();
		flushSync();
		await avanzar(5_000);
		expect(await cambiaAlAvanzar(500), diagnostico()).toBe(true);
	});

	it('13. Quitar animaciones, en los caminos 1 y 3', async () => {
		localStorage.setItem('animaciones', 'desactivadas');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(11_000);
		expect(await cambiaAlAvanzar(500), `automático: ${diagnostico()}`).toBe(false);
		await desmontar();

		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(500);
		expect(await cambiaAlAvanzar(500), `manual: ${diagnostico()}`).toBe(false);
	});

	it('14. Teléfono reduce: con "activadas" Kin cambia y con "sistema" queda quieto', async () => {
		vi.stubGlobal('matchMedia', (consulta: string) =>
			respuestaMedia(consulta.includes('prefers-reduced-motion'), consulta)
		);
		localStorage.setItem('animaciones', 'activadas');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(11_000);
		expect(await cambiaAlAvanzar(500), `activadas: ${diagnostico()}`).toBe(true);
		await desmontar();

		document.body.innerHTML = '';
		localStorage.setItem('animaciones', 'sistema');
		await montar(sesionCon([ID], 2, 3));
		await avanzar(11_000);
		expect(await cambiaAlAvanzar(500), `sistema: ${diagnostico()}`).toBe(false);
	});
});
