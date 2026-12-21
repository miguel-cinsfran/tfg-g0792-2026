// @vitest-environment jsdom
// La página arranca la sesión con el plan y las decisiones que devolvió
// la composición del motor, sin rehacerla ni perder los motivos.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { M } from '$lib/mensajes/ui';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	comenzar: vi.fn(),
	vistaPrevia: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: () => {} }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {}, anunciarAssertive: () => {},
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {}, precargar: () => {}, sonidosActivados: () => false }));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: () => {} }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: () => {} }));
vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
}));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve([]),
	obtenerUltimaSesion: () => Promise.resolve(null),
	cerrarSesion: () => Promise.resolve(),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => Promise.resolve(null),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({
	progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }),
}));
vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [], evaluarSugerenciasDeCierre: () => [],
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...args: unknown[]) => estadoMock.comenzar(...args),
	restaurar: () => {}, completarSerie: () => {}, corregirUltimaSerie: () => {},
	siguienteEjercicio: () => {}, omitirEjercicio: () => {}, registrarDolor: () => {}, corregirDolor: () => {},
	sustituir: () => {}, cancelar: () => {}, descartar: () => {},
	cerrar: async () => ({}) as never,
}));
vi.mock('$lib/motor/vista-previa', () => ({
	obtenerVistaPrevia: (...args: unknown[]) => estadoMock.vistaPrevia(...args),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('arranque de sesión con trazabilidad', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function vista() {
		return {
			tipo: 'FULL_BODY' as const,
			plan: [
				{
					ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10,
					rir_objetivo: 2, descanso_segundos: 60,
					motivos: ['R-SEL-07', 'R-CAN-01', 'R-TIE-01'],
				},
			],
			patrones_sin_pool: [],
			patrones_fuera_del_plan: [],
			decisiones: [
				{ regla: 'R-DIV-01' },
				{ regla: 'R-ELE-09', patron: 'CORE' },
			],
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.comenzar.mockReset();
		estadoMock.vistaPrevia.mockReset();
		estadoMock.vistaPrevia.mockReturnValue(vista());
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		localStorage.clear();
	});

	it('pasa a comenzar los motivos del plan y las decisiones del generador', async () => {
		const esperado = vista();
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.comenzar).toHaveBeenCalledTimes(1);
		});
		const args = estadoMock.comenzar.mock.calls[0];
		expect(args[0]).toEqual(esperado.plan);
		expect(args[0][0].motivos).toEqual(['R-SEL-07', 'R-CAN-01', 'R-TIE-01']);
		expect(args[1]).toBe('FULL_BODY');
		expect(args[3]).toEqual(esperado.decisiones);
	});

	it('abre Cómo se hace y muestra los motivos dentro del diálogo', () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000,
			plan: [{
				ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10,
				rir_objetivo: 2, descanso_segundos: 60,
				motivos: ['R-SEL-01', 'R-CAN-02'],
			}],
			indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
		};

		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = Array.from(document.body.querySelectorAll('button'))
			.find((b) => b.textContent?.trim() === M.sesion.botonComoHacer);
		expect(boton).toBeDefined();
		boton!.click();
		flushSync();

		const dialogo = document.querySelector('[role="dialog"]');
		expect(dialogo).not.toBeNull();
		const titulos = Array.from(dialogo!.querySelectorAll('h3')).map((h) => h.textContent?.trim());
		expect(titulos.at(-1)).toBe('Por qué este ejercicio');
		expect(dialogo?.textContent).toContain('No estuvo en tus últimas 2 sesiones.');
		expect(dialogo?.textContent).toContain('La cantidad se calcula a partir de la inicial de este ejercicio.');
	});
});
