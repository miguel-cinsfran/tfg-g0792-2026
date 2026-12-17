// @vitest-environment jsdom
//
// Comprueba que el cableado de errores llega al registro y al reporte, y
// que ninguna ruta, componente ni consulta sigue traduciendo un error por
// su cuenta.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import 'fake-indexeddb/auto';
import ImportarRespaldo from '$lib/components/ImportarRespaldo.svelte';
import { instalarCapturaGlobal } from '$lib/errores/captura-global';
import { leerErrores, borrarErrores } from '$lib/errores/registro';
import { textoDeError } from '$lib/errores/texto';
import { mensajePara } from '$lib/errores/mensajes';
import { armarReporte } from '$lib/errores/reporte';
import { restablecerBase } from '$lib/db/perfil';
import { db } from '$lib/db/db';

const { importarDatosMock, avisarMock } = vi.hoisted(() => ({
	importarDatosMock: vi.fn(),
	avisarMock: vi.fn(),
}));
vi.mock('$lib/importar/importar', () => ({
	importarDatos: (...args: unknown[]) => importarDatosMock(...args)
}));
vi.mock('$lib/a11y/avisar.svelte', () => ({ avisar: (...args: unknown[]) => avisarMock(...args) }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

const AHORA = Date.UTC(2026, 11, 16, 12, 0, 0);

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(AHORA);
	localStorage.clear();
	document.body.innerHTML = '<div id="live-assertive"></div>';
	importarDatosMock.mockReset();
	avisarMock.mockReset();
});

afterEach(() => {
	vi.useRealTimers();
	document.body.innerHTML = '';
	borrarErrores();
});

describe('cableado del registro', () => {
	it('un fallo en una pantalla montada llega al reporte sin el mensaje del error', async () => {
		const sensible = Object.assign(new Error('Juan 80 kg'), {
			code: 'ERR-DB-READ',
			stack: 'Error: Juan 80 kg\n    at leer (perfil.ts:12:20)',
		});
		importarDatosMock.mockRejectedValueOnce(sensible);
		const instancia = mount(ImportarRespaldo, {
			target: document.body,
			props: { onImportado: () => {} }
		});
		flushSync();

		const input = document.body.querySelector('input[type="file"]') as HTMLInputElement;
		let archivos: File[] | null = null;
		Object.defineProperty(input, 'files', {
			get: () => archivos,
			set: (v: File[] | null) => { archivos = v; },
			configurable: true
		});
		archivos = [new File(['{}'], 'respaldo.json')];
		input.dispatchEvent(new Event('change', { bubbles: true }));
		(document.body.querySelector('button') as HTMLButtonElement).click();
		for (let i = 0; i < 10; i++) await Promise.resolve();
		flushSync();

		const guardado = JSON.stringify(leerErrores());
		expect(guardado).toContain('ERR-DB-READ');
		expect(guardado).not.toContain('Juan 80 kg');
		const reporte = armarReporte('', leerErrores(), AHORA, 'Mozilla/5.0');
		expect(reporte).toContain('ERR-DB-READ');
		expect(reporte).not.toContain('Juan 80 kg');
		unmount(instancia);
	});

	it('un JSON inválido guarda el código que la persona oyó', async () => {
		const instancia = mount(ImportarRespaldo, {
			target: document.body,
			props: { onImportado: () => {} }
		});
		flushSync();

		const input = document.body.querySelector('input[type="file"]') as HTMLInputElement;
		let archivos: File[] | null = null;
		Object.defineProperty(input, 'files', {
			get: () => archivos,
			set: (v: File[] | null) => { archivos = v; },
			configurable: true
		});
		archivos = [new File(['esto no es json'], 'roto.json')];
		input.dispatchEvent(new Event('change', { bubbles: true }));
		(document.body.querySelector('button') as HTMLButtonElement).click();
		for (let i = 0; i < 10; i++) await Promise.resolve();
		flushSync();

		expect(avisarMock).toHaveBeenCalledWith(mensajePara('ERR-IMPORT-INVALID'), 'error');
		expect(leerErrores().at(-1)?.codigo).toBe('ERR-IMPORT-INVALID');
		unmount(instancia);
	});

	it('un code que no es ERR-* cae al respaldo en el texto y en lo guardado', () => {
		const e = Object.assign(new Error('fallo'), { code: 'UNIMPLEMENTED' });
		expect(textoDeError(e, 'ERR-DB-READ')).toBe(mensajePara('ERR-DB-READ'));
		expect(leerErrores().at(-1)?.codigo).toBe('ERR-DB-READ');
	});

	it('un unhandledrejection con reason llega al registro', () => {
		const desinstalar = instalarCapturaGlobal();
		const evento = Object.assign(new Event('unhandledrejection'), {
			reason: Object.assign(new Error('fallo de red'), {
				code: 'ERR-INESPERADO',
				stack: 'Error: fallo de red\n    at X (a.ts:1:1)',
			}),
		});
		window.dispatchEvent(evento);

		expect(leerErrores()).toHaveLength(1);
		expect(leerErrores()[0].codigo).toBe('ERR-INESPERADO');
		desinstalar();
	});

	it('borrar todos los datos deja el registro vacío', async () => {
		localStorage.setItem('calistenia-errores', JSON.stringify([
			{
				fecha: new Date(AHORA).toISOString(),
				version: '1.0.0',
				codigo: 'ERR-DB-READ',
				ruta: '/progreso',
				nombre: 'Error',
				pila: []
			},
		]));
		// Dexie resuelve la transacción con timers reales.
		vi.useRealTimers();
		if (!db.isOpen()) await db.open();
		await restablecerBase();
		expect(leerErrores()).toEqual([]);
	});
});

// Los dos sitios donde la pantalla fatal traduce data.error están
// declarados: el valor ya es un código y el efecto del layout lo guarda.
// Las pruebas se excluyen: comprueban textos, no cablean errores.
const DECLARADOS = [
	{ archivo: 'src/routes/+layout.svelte', fragmento: 'mensajePara(data.error)' },
];

function* archivos(raiz: string): Generator<string> {
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		if (statSync(completa).isDirectory()) yield* archivos(completa);
		else if (/\.(svelte|ts)$/.test(entrada) && !entrada.endsWith('.test.ts')) yield completa;
	}
}

describe('sin traducciones sueltas', () => {
	it('mensajePara solo aparece en los casos declarados', () => {
		const fallos: string[] = [];
		for (const raiz of ['src/routes', 'src/lib/components', 'src/lib/db']) {
			for (const archivo of archivos(raiz)) {
				const lineas = readFileSync(archivo, 'utf8').split('\n');
				lineas.forEach((linea, i) => {
					if (!linea.includes('mensajePara(')) return;
					if (DECLARADOS.some((d) => d.archivo === archivo && linea.includes(d.fragmento))) return;
					fallos.push(`${archivo}:${i + 1}`);
				});
			}
		}
		expect(fallos).toEqual([]);
	});
});
