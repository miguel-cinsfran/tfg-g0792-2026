// @vitest-environment jsdom
//
// Las cinco pestañas y los temas de la Ayuda sin Kin: ni figura, ni tarima,
// ni globo, ni consejos, ni ajustes que no harían nada.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, tick } from 'svelte';
import { M } from '$lib/mensajes/ui';
import { establecerKinSeMuestra } from '$lib/kin/presencia';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import PaginaInicio from './+page.svelte';
import PaginaBiblioteca from './biblioteca/+page.svelte';
import PaginaProgreso from './progreso/+page.svelte';
import PaginaPerfil from './perfil/+page.svelte';
import PaginaAyuda from './ayuda/+page.svelte';
import PaginaTema from './ayuda/[tema]/+page.svelte';
import PaginaAudio from './config/audio/+page.svelte';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as unknown[],
	dolor: [] as unknown[],
	bloqueados: [] as unknown[],
	estados: [] as unknown[],
	tema: 'sonidos' as string,
	gotoMock: vi.fn(),
	avisarMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) =>
		params ? ruta.replace('[tema]', params.tema ?? '') : ruta,
	base: '',
}));

vi.mock('$app/state', () => ({
	page: {
		get params() { return { tema: estadoMock.tema }; },
		get url() { return { get searchParams() { return new URLSearchParams(''); } }; },
	},
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: unknown) => void) => {
		alRecibir(estadoMock.perfil);
		return () => {};
	},
	suscribirBloqueados: (alRecibir: (bloqueados: unknown) => void) => {
		alRecibir([...estadoMock.bloqueados]);
		return () => {};
	},
	suscribirEstados: (alRecibir: (estados: unknown) => void) => {
		alRecibir([...estadoMock.estados]);
		return () => {};
	},
	suscribirHistorial: (alRecibir: (historial: unknown) => void) => {
		alRecibir([...estadoMock.historial]);
		return () => {};
	},
	suscribirHistorialDolor: (alRecibir: (dolor: unknown) => void) => {
		alRecibir([...estadoMock.dolor]);
		return () => {};
	},
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => Promise.resolve(null),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	obtenerEstadosBloqueados: () => Promise.resolve(estadoMock.bloqueados),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => Promise.resolve(estadoMock.dolor),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	sonarMuestra: () => {},
	sonarGolpe: () => {},
	precargar: () => {},
	sonidosActivados: () => true,
	volumenEfectos: () => 1,
}));

vi.mock('$lib/sonido/muestra-de-ritmo', () => ({
	escucharDosRepeticiones: () => () => {},
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: () => {},
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {},
	anunciarAssertive: () => {},
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estadoMock.avisarMock(...args),
	obtenerAvisoVisible: () => null,
	limpiarAvisoVisible: () => {},
	resetearAvisoVisible: () => {},
}));

const PANTALLAS = [
	{ nombre: 'Inicio', componente: PaginaInicio, contenido: M.inicio.botonEmpezarEntrenamiento },
	{ nombre: 'Ejercicios', componente: PaginaBiblioteca, contenido: M.biblioteca.titulo },
	{ nombre: 'Progreso', componente: PaginaProgreso, contenido: M.progreso.botonIniciarPrimeraSesion },
	{ nombre: 'Perfil', componente: PaginaPerfil, contenido: M.perfil.resumen.datosPersonales },
	{ nombre: 'Ayuda', componente: PaginaAyuda, contenido: M.ayuda.autoria },
];

describe('las cinco pantallas sin Kin', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('mostrar-kin', '0');
		localStorage.setItem('animaciones', 'desactivadas');
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.dolor = [];
		estadoMock.bloqueados = [];
		estadoMock.estados = [];
		estadoMock.tema = 'sonidos';
		estadoMock.gotoMock.mockReset();
		Element.prototype.scrollIntoView = () => {};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it.each(PANTALLAS)('$nombre no monta figura, tarima ni globo y el foco sigue en el título', async ({ componente, contenido }) => {
		instancia = mount(componente, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(contenido);
		});

		expect(document.querySelector('.tarima')).toBeNull();
		expect(document.querySelector('.globo')).toBeNull();
		expect(document.querySelector('[aria-label^="Kin: "]')).toBeNull();
		expect(document.activeElement).toBe(document.querySelector('h1'));
	});

	it('sin sesiones y sin Kin, Progreso dice el estado antes del botón', async () => {
		instancia = mount(PaginaProgreso, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.progreso.sinSesiones);
		});

		const paradas = [...document.body.querySelectorAll('h1, p, button')];
		expect(paradas[0]?.tagName).toBe('H1');
		expect(paradas[1]?.textContent?.trim()).toBe('Todavía no hay sesiones.');
		expect(paradas[2]?.textContent?.trim()).toBe(M.progreso.botonIniciarPrimeraSesion);
	});

	it('no abre ningún consejo y «Iniciar entrenamiento» lleva directo a la sesión', async () => {
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', JSON.stringify([]));
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.inicio.proximaSesionTitulo);
		});

		expect(document.querySelector('[role="dialog"]')).toBeNull();
		const boton = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.inicio.botonEmpezarEntrenamiento,
		);
		boton?.click();
		flushSync();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('al reactivar Kin vuelve el consejo del primer entrenamiento', async () => {
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', JSON.stringify([]));
		establecerKinSeMuestra(true);
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelector('[role="dialog"]')).not.toBeNull();
		});
	});

	it('Sonido y música no muestra la fila «Voz de Kin»', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const titulos = [...document.body.querySelectorAll('.fila-configuracion')].map(
			(b) => b.querySelector('span')?.firstElementChild?.textContent?.trim(),
		);
		expect(titulos).toEqual([
			M.configuracion.audio.musica,
			M.configuracion.audio.efectosDeSonido,
			M.configuracion.audio.voz.titulo,
		]);
	});

	it('la Ayuda no muestra el grupo «Consejos de Kin»', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const h2s = [...document.body.querySelectorAll('h2')].map((h) => h.textContent);
		expect(h2s).not.toContain('Consejos de Kin');
		expect(document.querySelector('[role="switch"]')).toBeNull();
	});

	it('la guía de sonidos no muestra el grupo «Voz de Kin»', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const h2s = [...document.body.querySelectorAll('h2')].map((h) => h.textContent);
		expect(h2s).not.toContain('Voz de Kin');
		expect(document.body.textContent).not.toContain(M.kin.sonidos.nombres.feliz);
	});

	it('el tema Kin cuenta que se puede entrenar sin él', async () => {
		establecerKinSeMuestra(true);
		estadoMock.tema = 'kin';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();
		await tick();

		expect(document.body.textContent).toContain('Entrenar sin Kin');
		expect(document.body.textContent).toContain(
			'En Configuración, Pantalla, desactiva «Mostrar a Kin». Se quitan su figura, su voz, sus consejos y su festejo. Los dibujos de los ejercicios y los sonidos de la sesión siguen igual.',
		);
	});
});
