// @vitest-environment jsdom
//
// El marco de un paso del registro vive en una sola pieza. Este recorrido
// lee las pantallas del alta y exige que ninguna vuelva a escribir la
// guarda ni la cabecera por su cuenta, y prueba el contrato del marco.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import PantallaPaso from './PantallaPaso.svelte';
import { M } from '$lib/mensajes/ui';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estado = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	puedeVisitar: true,
	pasoPendiente: '/onboarding/datos',
	pasoAnterior: '/onboarding/disclaimer' as string | null,
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$lib/onboarding/estado', () => ({
	puedeVisitar: () => estado.puedeVisitar,
	pasoPendiente: () => estado.pasoPendiente,
	pasoAnterior: () => estado.pasoAnterior,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
}));

function contenido() {
	return createRawSnippet(() => ({ render: () => '<p>Contenido propio</p>' }));
}

const EXCLUIDOS: ReadonlyMap<string, string> = new Map([
	['onboarding/+page.svelte', 'la entrada redirige en load antes de renderizar'],
	['onboarding/bienvenida/+page.svelte', 'es la bienvenida, previa a los pasos con datos'],
	['onboarding/disclaimer/+page.svelte', 'es el aviso médico, con aceptación propia'],
	['onboarding/recuperar/+page.svelte', 'restaura los datos desde una copia de seguridad y no es un paso del registro']
]);

function listarPaginas(dir: string, raiz: string): string[] {
	const encontradas: string[] = [];
	for (const entrada of readdirSync(dir)) {
		const completa = join(dir, entrada);
		if (statSync(completa).isDirectory()) {
			encontradas.push(...listarPaginas(completa, raiz));
		} else if (entrada === '+page.svelte') {
			encontradas.push(completa.slice(raiz.length + 1).split('\\').join('/'));
		}
	}
	return encontradas.sort();
}

const PAGINAS_ONBOARDING = listarPaginas('src/routes/onboarding', 'src/routes');
const PASOS = PAGINAS_ONBOARDING.filter((p) => !EXCLUIDOS.has(p));

function referenciaTituloDe(carpeta: string): string {
	const clave =
		carpeta === 'dolor-preexistente'
			? 'dolor'
			: carpeta.startsWith('evaluacion/')
				? carpeta.replace('/', '.')
				: carpeta;
	return `M.onboarding.${clave}.titulo`;
}

function textoDeReferencia(referencia: string): string {
	let actual: unknown = M;
	for (const parte of referencia.slice(2).split('.')) {
		actual = (actual as Record<string, unknown>)[parte];
	}
	if (typeof actual !== 'string') {
		throw new Error(`referencia ${referencia} no resuelve a texto en M`);
	}
	return actual;
}

describe('marco único de los pasos del registro', () => {
	it('las cuatro pantallas sin marco siguen presentes con su motivo', () => {
		for (const ruta of EXCLUIDOS.keys()) {
			expect(
				PAGINAS_ONBOARDING.includes(ruta),
				`${ruta}: ${EXCLUIDOS.get(ruta)}`
			).toBe(true);
			expect(existsSync(join('src/routes', ruta))).toBe(true);
		}
	});

	it('hay pasos con marco para revisar', () => {
		expect(PASOS.length).toBeGreaterThanOrEqual(10);
	});

	it('ningún título se repite entre pasos', () => {
		const titulos = PASOS.map((paso) => {
			const codigo = readFileSync(join('src/routes', paso), 'utf-8');
			const titulo = codigo.match(/\btitulo\s*=\s*\{(M\.onboarding\.[A-Za-z0-9_.]+)\}/)?.[1];
			return titulo === undefined ? null : textoDeReferencia(titulo);
		});
		expect(titulos.every((t) => t !== null)).toBe(true);
		expect(new Set(titulos).size, 'cada paso tiene un título distinto').toBe(titulos.length);
	});

	for (const paso of PASOS) {
		it(`${paso} usa el marco compartido con su ruta y su título`, () => {
			const codigo = readFileSync(join('src/routes', paso), 'utf-8');
			const carpeta = paso.slice('onboarding/'.length, -'/+page.svelte'.length);
			expect(codigo, `${paso} delega en PantallaPaso o PruebaRepeticiones`).toMatch(
				/<\s*(PantallaPaso|PruebaRepeticiones)\b/
			);
			expect(codigo.match(/\bruta\s*=\s*["']([^"']+)["']/)?.[1], `${paso} pasa su propia ruta`).toBe(
				`/onboarding/${carpeta}`
			);
			expect(
				codigo.match(/\btitulo\s*=\s*\{(M\.onboarding\.[A-Za-z0-9_.]+)\}/)?.[1],
				`${paso} pasa su propio título`
			).toBe(referenciaTituloDe(carpeta));
			for (const prohibido of ['puedeVisitar(', 'enfocarPrincipal(', '<Cabecera']) {
				expect(codigo, `${paso} no escribe ${prohibido} por su cuenta`).not.toContain(prohibido);
			}
		});
	}
});

describe('PantallaPaso', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		document.title = '';
		estado.gotoMock.mockReset();
		estado.puedeVisitar = true;
		estado.pasoPendiente = '/onboarding/datos';
		estado.pasoAnterior = '/onboarding/disclaimer';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('pone la cabecera con foco, el título de la ventana y el id del grupo', () => {
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/datos',
				titulo: 'Tus datos',
				idTitulo: 'titulo-datos',
				children: contenido(),
			},
		});
		flushSync();

		const enOrden = [...document.body.querySelectorAll('button, h1')];
		expect(enOrden[0].getAttribute('aria-label')).toBe(M.componentes.botonVolver.atras);
		expect(enOrden[1].tagName).toBe('H1');
		expect(enOrden[1].id).toBe('titulo-datos');
		expect(enOrden[1].textContent).toBe('Tus datos');
		expect(enOrden[1].getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(enOrden[1]);
		expect(document.title).toBe('Tus datos');
		expect(document.body.textContent).toContain('Contenido propio');
		expect(estado.gotoMock).not.toHaveBeenCalled();
	});

	it('la guarda lleva al paso pendiente cuando la ruta no es visitable', () => {
		estado.puedeVisitar = false;
		estado.pasoPendiente = '/onboarding/objetivo';

		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/resumen',
				titulo: 'Resumen',
				children: contenido(),
			},
		});
		flushSync();

		expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding/objetivo', { replaceState: true });
	});

	it('Atrás va al paso anterior real y al inicio del registro si no hay anterior', () => {
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/datos',
				titulo: 'Tus datos',
				children: contenido(),
			},
		});
		flushSync();

		(document.body.querySelector('button') as HTMLButtonElement).click();
		expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding/disclaimer');

		unmount(instancia);
		estado.pasoAnterior = null;
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/datos',
				titulo: 'Tus datos',
				children: contenido(),
			},
		});
		flushSync();

		(document.body.querySelector('button') as HTMLButtonElement).click();
		expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding');
	});

	it('sin continuar no dibuja la barra', () => {
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/resumen',
				titulo: 'Resumen',
				children: contenido(),
			},
		});
		flushSync();

		expect(document.body.querySelector('[role="region"]')).toBeNull();
	});

	it('con alTocar pone la barra al final y llama al manejador', () => {
		const alTocar = vi.fn();
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/objetivo',
				titulo: 'Objetivo',
				continuar: { alTocar, id: 'continuar' },
				children: contenido(),
			},
		});
		flushSync();

		const botones = [...document.body.querySelectorAll('button')];
		expect(botones.map((b) => b.id)).toEqual(['', 'continuar']);
		expect(botones[1].textContent?.trim()).toBe(M.onboarding.comun.continuar);
		botones[1].click();
		expect(alTocar).toHaveBeenCalledTimes(1);
	});

	it('con formulario asocia el botón de envío al formulario del paso', () => {
		instancia = mount(PantallaPaso, {
			target: document.body,
			props: {
				ruta: '/onboarding/datos',
				titulo: 'Tus datos',
				continuar: { formulario: 'form-datos-alta' },
				children: contenido(),
			},
		});
		flushSync();

		const boton = document.body.querySelector('button[type="submit"]');
		expect(boton?.getAttribute('form')).toBe('form-datos-alta');
		expect(boton?.textContent?.trim()).toBe(M.onboarding.comun.continuar);
	});
});
