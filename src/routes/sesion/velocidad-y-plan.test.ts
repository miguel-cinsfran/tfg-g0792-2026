// @vitest-environment jsdom
// Con repeticiones lentas en automático, el plan con el que arranca la sesión
// y la vista previa del cierre salen con los cuatro segundos de la velocidad
// guardada, no con la cota de tres de la regla.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { crearCierre } from '$lib/sesion/cierre-en-curso.svelte';
import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { Perfil, SesionCompletada, SesionEnCurso } from '$lib/motor/schema';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown as Perfil,
	sesionActual: null as SesionEnCurso | null,
	comenzar: vi.fn(),
	cerrar: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: () => {} }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {}, anunciarAssertive: () => {},
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}, precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: () => {} }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: () => {} }));
vi.mock('$lib/errores/registro', () => ({
	guardarError: (e: unknown) => { throw e; },
}));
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
	cerrar: (...args: unknown[]) => estadoMock.cerrar(...args),
	restaurar: () => {}, completarSerie: () => {}, corregirUltimaSerie: () => {},
	siguienteEjercicio: () => {}, omitirEjercicio: () => {}, registrarDolor: () => {},
	corregirDolor: () => {}, sustituir: () => {}, cancelar: () => {}, descartar: () => {},
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('velocidad lenta en el arranque y en el cierre', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '4');
		establecerCatalogo(catalogo);
		estadoMock.perfil = perfilBase({ duracion_sesion_min: 20 });
		estadoMock.sesionActual = null;
		estadoMock.comenzar.mockReset();
		estadoMock.cerrar.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		establecerCatalogo([]);
	});

	it('el plan con el que arranca la sesión es el recortado con cuatro segundos', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.comenzar).toHaveBeenCalledTimes(1);
		});
		const conCuatro = obtenerVistaPrevia(estadoMock.perfil, [], null, catalogo, 4).plan;
		const conTres = obtenerVistaPrevia(estadoMock.perfil, [], null, catalogo, 3).plan;
		expect(conCuatro, 'el recorte cambia entre tres y cuatro segundos').not.toEqual(conTres);
		expect(estadoMock.comenzar.mock.calls[0][0], 'la sesión recibe el plan lento').toEqual(conCuatro);
		expect(estadoMock.comenzar.mock.calls[0][0], 'no recibe el plan de tres segundos').not.toEqual(conTres);
	});

	it('la vista previa del cierre usa la velocidad elegida', async () => {
		const resultado: SesionCompletada = sesionBase({
			ejercicios: [], duracion_minutos: 20, cancelada_por_dolor: false,
		});
		estadoMock.cerrar.mockResolvedValue(resultado);
		const cierre = crearCierre();
		await cierre.cerrar({ decirResultado: false });

		expect(cierre.error).toBeNull();
		const conCuatro = obtenerVistaPrevia(estadoMock.perfil, [], resultado, catalogo, 4).plan;
		const conTres = obtenerVistaPrevia(estadoMock.perfil, [], resultado, catalogo, 3).plan;
		expect(conCuatro, 'el recorte cambia entre tres y cuatro segundos').not.toEqual(conTres);
		expect(cierre.vistaPrevia?.plan, 'el cierre recibe el plan lento').toEqual(conCuatro);
		expect(cierre.vistaPrevia?.plan, 'no recibe el plan de tres segundos').not.toEqual(conTres);
	});
});
