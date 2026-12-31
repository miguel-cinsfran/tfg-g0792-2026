// @vitest-environment jsdom
//
// El script previo al dibujo de app.html duplica la regla de resolución
// de aspecto.ts: corre antes del bundle y no puede importarlo. Esta
// prueba ata los dos ejecutando el script en jsdom y comparando el
// data-tema que deja con lo que devuelve resolverTemaAspecto.

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	aplicarTema,
	leerAspecto,
	resolverTemaAspecto
} from '$lib/aspecto/aspecto';
import { resolverMovimiento, type PreferenciaAnimaciones } from '$lib/aspecto/movimiento';

const html = readFileSync('src/app.html', 'utf-8');

const guiones = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (guiones.length !== 1) {
	throw new Error(
		`app.html debe traer un solo script en linea, hay ${guiones.length}`
	);
}
const guion = guiones[0][1];

// Sin parpadeo: el script pinta antes de que SvelteKit dibuje.
const posicionGuion = html.indexOf('<script>');
const posicionHead = html.indexOf('%sveltekit.head%');
if (posicionGuion > posicionHead) {
	throw new Error(
		'el script previo al dibujo debe ir antes de %sveltekit.head%'
	);
}

function preparar(preferencia: string | null, sistemaEnOscuro: boolean): void {
	localStorage.clear();
	if (preferencia !== null) localStorage.setItem('aspecto', preferencia);
	window.matchMedia = ((consulta: string) => ({
		matches: sistemaEnOscuro,
		media: consulta,
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	})) as unknown as typeof window.matchMedia;
	document.documentElement.removeAttribute('data-tema');
	document.documentElement.removeAttribute('data-movimiento');
	document.head.innerHTML = '<meta name="theme-color" content="#F7F4EE" />';
}

function temaDelGuion(
	preferencia: string | null,
	sistemaEnOscuro: boolean
): string {
	preparar(preferencia, sistemaEnOscuro);
	const esperado = resolverTemaAspecto(leerAspecto(), sistemaEnOscuro);
	new Function(guion)();
	return `${document.documentElement.getAttribute('data-tema')}|${esperado}`;
}

describe('script previo al dibujo de app.html', () => {
	beforeEach(() => {
		document.documentElement.removeAttribute('data-tema');
		document.documentElement.removeAttribute('data-movimiento');
	});

	it('sistema con telefono en oscuro deja "oscuro"', () => {
		const [puesto, esperado] = temaDelGuion(null, true).split('|');
		expect(esperado).toBe('oscuro');
		expect(puesto).toBe(esperado);
	});

	it('sistema con telefono en claro deja "claro"', () => {
		const [puesto, esperado] = temaDelGuion(null, false).split('|');
		expect(esperado).toBe('claro');
		expect(puesto).toBe(esperado);
	});

	it('"contraste" guardado deja "contraste" aunque el telefono este en claro', () => {
		const [puesto, esperado] = temaDelGuion('contraste', false).split('|');
		expect(esperado).toBe('contraste');
		expect(puesto).toBe(esperado);
	});

	it('"oscuro" guardado deja "oscuro" aunque el telefono este en claro', () => {
		const [puesto, esperado] = temaDelGuion('oscuro', false).split('|');
		expect(esperado).toBe('oscuro');
		expect(puesto).toBe(esperado);
	});
});

// El color de la meta también está duplicado: si el script se queda con
// uno viejo, la barra cambia de color al cargar el bundle.
describe('color de theme-color del script previo al dibujo', () => {
	const meta = (): string | null =>
		document
			.querySelector('meta[name="theme-color"]')
			?.getAttribute('content') ?? null;

	for (const [preferencia, sistemaEnOscuro, tema] of [
		['claro', false, 'claro'],
		['oscuro', false, 'oscuro'],
		['contraste', false, 'contraste']
	] as const) {
		it(`el script pone en "${tema}" el mismo color que aplicarTema`, async () => {
			preparar(preferencia, sistemaEnOscuro);
			new Function(guion)();
			const delGuion = meta();
			await aplicarTema(tema);
			expect(delGuion).toMatch(/^#[0-9A-Fa-f]{6}$/);
			expect(delGuion).toBe(meta());
		});
	}
});

// El atributo decide el CSS desde el primer cuadro: el script no puede
// importar el módulo, así que se comprueba que coincide con resolverMovimiento
// para las tres opciones. La clave vieja se ignora en los dos sitios.
describe('movimiento del script previo al dibujo de app.html', () => {
	const matchMediaOriginal = window.matchMedia;

	function estadoDelGuion(preferencia: string | null, reduce: boolean, vieja: boolean): string {
		localStorage.clear();
		if (preferencia !== null) localStorage.setItem('animaciones', preferencia);
		if (vieja) localStorage.setItem('quitar-animaciones', '1');
		window.matchMedia = ((consulta: string) => ({
			matches: consulta.includes('prefers-reduced-motion') ? reduce : false,
			media: consulta,
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false
		})) as unknown as typeof window.matchMedia;
		document.documentElement.removeAttribute('data-movimiento');
		new Function(guion)();
		return document.documentElement.getAttribute('data-movimiento') ?? '';
	}

	function estadoMovimiento(
		preferencia: PreferenciaAnimaciones | null,
		reduce: boolean,
		vieja: boolean
	): string {
		const puesto = estadoDelGuion(preferencia, reduce, vieja);
		const esperado = resolverMovimiento(preferencia ?? 'activadas', reduce) ? 'activo' : 'quieto';
		return `${puesto}|${esperado}`;
	}

	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('sin nada guardado y con el teléfono reduciendo deja "activo"', () => {
		expect(estadoDelGuion(null, true, false)).toBe('activo');
	});

	for (const [preferencia, reduce, vieja] of [
		[null, false, false],
		[null, true, false],
		['sistema', false, false],
		['sistema', true, false],
		['activadas', false, false],
		['activadas', true, false],
		['desactivadas', false, false],
		['desactivadas', true, false],
		[null, false, true],
		[null, true, true],
		['sistema', false, true]
	] as const) {
		it(`pone ${resolverMovimiento(preferencia ?? 'activadas', reduce) ? 'activo' : 'quieto'} con ${preferencia ?? 'sin clave nueva'}, teléfono ${reduce} y clave vieja ${vieja}`, () => {
			const [puesto, esperado] = estadoMovimiento(preferencia, reduce, vieja).split('|');
			expect(puesto).toBe(esperado);
		});
	}
});
