// @vitest-environment jsdom
//
// Recorre todas las pantallas bajo src/routes/config, las monta y comprueba
// que sus controles siguen el orden fijo del documento. Agregar una pantalla
// nueva la incluye sola.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import type { Component } from 'svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { M } from '$lib/mensajes/ui';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	sonarMock: vi.fn(),
	vibrarMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: vi.fn(),
	onNavigate: vi.fn(),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: '',
}));

vi.mock('$app/state', () => ({
	page: {
		url: {
			pathname: '/',
			searchParams: new URLSearchParams(),
		},
		params: {},
	},
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: vi.fn(),
	sonidosActivados: () => true,
	establecerSonidos: vi.fn(),
	volumenEfectos: () => 1,
	establecerVolumenEfectos: vi.fn(),
	temaSonidos: () => 'efectos',
	establecerTemaSonidos: vi.fn(),
	sonarMuestra: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args),
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: () => false },
	registerPlugin: () => ({ anunciar: () => Promise.resolve() }),
}));

vi.mock('@capacitor/filesystem', () => ({
	Filesystem: { writeFile: () => Promise.resolve({ uri: 'file:///tmp/x.json' }) },
	Directory: { Cache: 'CACHE' },
	Encoding: { UTF8: 'utf8' },
}));

vi.mock('@capacitor/share', () => ({
	Share: { share: () => Promise.resolve() },
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
	guardarPerfil: () => Promise.resolve(1),
	actualizarPerfil: () => Promise.resolve(1),
	borrarPerfil: () => Promise.resolve(),
	restablecerBase: () => Promise.resolve(),
}));

vi.mock('$lib/db/estado', () => ({
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
	obtenerEstadosTodos: () => Promise.resolve([]),
	obtenerEstado: () => Promise.resolve(undefined),
	obtenerEstadosBloqueados: () => Promise.resolve([]),
	guardarEstado: () => Promise.resolve(),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	marcarResuelto: () => Promise.resolve(),
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve([]),
	obtenerSesionPorId: () => Promise.resolve(null),
	cerrarSesion: () => Promise.resolve(),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => Promise.resolve([]),
}));

const MODULOS = import.meta.glob<Component>('./**/+page.svelte', { import: 'default' });

type Categoria = 'interruptor' | 'valor' | 'opciones' | 'enlace';

const ORDEN: readonly Categoria[] = ['interruptor', 'valor', 'opciones', 'enlace'];

// En Sesión la preparación solo existe en modo automático y su tiempo
// depende de la velocidad elegida antes: sus botones de más y menos van
// después de las opciones de modo y velocidad.
const EXCEPCIONES: Record<string, readonly Categoria[]> = {
	'sesion': ['interruptor', 'opciones', 'valor'],
	'pantalla': ['enlace', 'interruptor'],
};

function categoriaDe(el: Element): Categoria | null {
	if (el.getAttribute('role') === 'switch') return 'interruptor';
	if (el.matches('input[type="range"]')) return 'valor';
	if (el.getAttribute('aria-label')?.startsWith(M.configuracion.sesion.masTiempo) ||
		el.getAttribute('aria-label')?.startsWith(M.configuracion.sesion.menosTiempo)) return 'valor';
	if (el.matches('input[type="radio"], input[type="checkbox"]')) return 'opciones';
	if (el.matches('button.fila-configuracion, a.fila-configuracion')) return 'enlace';
	return null;
}

function categoriasEnOrden(): Categoria[] {
	const encontradas: Categoria[] = [];
	for (const el of document.body.querySelectorAll('*')) {
		const categoria = categoriaDe(el);
		if (categoria !== null) encontradas.push(categoria);
	}
	return encontradas;
}

let instancia: ReturnType<typeof mount> | null = null;

async function montarPantalla(componente: Component): Promise<void> {
	instancia = mount(componente, { target: document.body });
	flushSync();
	await vi.waitFor(() => {
		expect(document.body.querySelector('h1'), 'la pantalla nunca rindio su h1').not.toBeNull();
	});
	for (let i = 0; i < 3; i += 1) {
		await new Promise((r) => setTimeout(r, 0));
	}
	flushSync();
}

describe('orden de controles de las pantallas de Configuración', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.perfil = perfilBase();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = null;
		document.body.innerHTML = '';
	});

	for (const [clave, cargar] of Object.entries(MODULOS)) {
		const nombre = clave.replace(/^\.\//, '').replace(/\/\+page\.svelte$/, '');

		it(`${nombre}: interruptores, valor, opciones y filas de navegación`, async () => {
			if (nombre === 'sesion') localStorage.setItem('modo-sesion', 'automatico');
			const Comp = await cargar();
			await montarPantalla(Comp);

			const permitidas = EXCEPCIONES[nombre] ?? ORDEN;
			const encontradas = categoriasEnOrden();
			for (let i = 0; i < encontradas.length; i += 1) {
				const posicion = permitidas.indexOf(encontradas[i]);
				expect(posicion, `categoría fuera del orden en ${nombre}: ${encontradas[i]}`).not.toBe(-1);
				if (i === 0) continue;
				const anterior = permitidas.indexOf(encontradas[i - 1]);
				expect(
					posicion,
					`${encontradas[i]} aparece después de ${encontradas[i - 1]} en ${nombre}`
				).toBeGreaterThanOrEqual(anterior);
			}
		});
	}
});
