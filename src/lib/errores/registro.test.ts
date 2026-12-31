// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import paquete from '../../../package.json' with { type: 'json' };
import { guardarError, leerErrores, borrarErrores, CLAVE_REGISTRO } from './registro';

const AHORA = Date.UTC(2026, 11, 16, 12, 0, 0);
const LIMITE = 20;

function error(code: string, mensaje: string): Error {
	const e = Object.assign(new Error(mensaje), { code });
	e.stack = [
		`Error: ${mensaje}`,
		'    at leer (src/lib/db/perfil.ts:12:20)',
		'    at suscribir (src/lib/db/consultas.ts:15:9)',
	].join('\n');
	return e;
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(AHORA);
	localStorage.clear();
	window.history.replaceState({}, '', '/config/datos');
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('registro de errores', () => {
	it('guarda fecha ISO, versión, código, patrón de ruta, nombre y pila sin el mensaje', () => {
		guardarError(error('ERR-DB-READ', 'Juan 80 kg'), AHORA);

		const [entrada] = leerErrores();
		expect(entrada).toMatchObject({
			fecha: new Date(AHORA).toISOString(),
			version: paquete.version,
			codigo: 'ERR-DB-READ',
			ruta: '/config/datos',
			nombre: 'Error',
		});
		expect(entrada.pila).toEqual([
			'at leer (src/lib/db/perfil.ts:12:20)',
			'at suscribir (src/lib/db/consultas.ts:15:9)',
		]);
		expect(JSON.stringify(leerErrores())).not.toContain('Juan 80 kg');
	});

	it('guarda solo el patrón de la ruta, sin el identificador del ejercicio', () => {
		window.history.replaceState({}, '', '/biblioteca/ej-001-flexiones');
		guardarError(error('ERR-DB-READ', 'fallo'), AHORA);
		expect(leerErrores()[0].ruta).toBe('/biblioteca/[id]');
	});

	it('guarda el patrón de la pantalla de movimiento antes que el del detalle', () => {
		window.history.replaceState({}, '', '/biblioteca/movimiento/PUSH_H');
		guardarError(error('ERR-DB-READ', 'fallo'), AHORA);
		expect(leerErrores()[0].ruta).toBe('/biblioteca/movimiento/[patron]');
	});

	it('guarda solo el patrón de la ruta, sin el identificador de la sesión', () => {
		window.history.replaceState({}, '', '/progreso/sesion-123');
		guardarError(error('ERR-DB-READ', 'fallo'), AHORA);
		expect(leerErrores()[0].ruta).toBe('/progreso/[id]');
	});

	it('guarda hasta seis líneas de pila que empiezan con at', () => {
		const e = error('ERR-DB-READ', 'fallo');
		e.stack = [
			'Error: fallo',
			...Array.from({ length: 9 }, (_, i) => `    at paso${i} (archivo.ts:${i}:1)`),
		].join('\n');
		guardarError(e, AHORA);
		expect(leerErrores()[0].pila).toHaveLength(6);
		expect(leerErrores()[0].pila.every((linea) => linea.startsWith('at '))).toBe(true);
	});

	it('el más nuevo queda al final y conserva solo los últimos veinte', () => {
		for (let i = 0; i < LIMITE + 5; i++) {
			guardarError(
				Object.assign(new Error(`fallo ${i}`), { code: 'ERR-DB-WRITE', stack: undefined }),
				AHORA + i * 6000,
			);
		}
		const entradas = leerErrores();
		expect(entradas).toHaveLength(LIMITE);
		expect(entradas[0].fecha).toBe(new Date(AHORA + 5 * 6000).toISOString());
		expect(entradas[LIMITE - 1].fecha).toBe(
			new Date(AHORA + (LIMITE + 4) * 6000).toISOString(),
		);
	});

	it('no guarda dos veces el mismo error dentro de cinco segundos', () => {
		const e = error('ERR-DB-READ', 'fallo');
		guardarError(e, AHORA);
		guardarError(e, AHORA + 4999);
		expect(leerErrores()).toHaveLength(1);
	});

	it('vuelve a guardar el mismo error pasados cinco segundos', () => {
		const e = error('ERR-DB-READ', 'fallo');
		guardarError(e, AHORA);
		guardarError(e, AHORA + 5000);
		expect(leerErrores()).toHaveLength(2);
	});

	it('empieza vacío y no lanza con contenido dañado', () => {
		localStorage.setItem(CLAVE_REGISTRO, '{no es json');
		expect(leerErrores()).toEqual([]);
		expect(() => guardarError(error('ERR-DB-READ', 'fallo'), AHORA)).not.toThrow();
		expect(leerErrores()).toHaveLength(1);
	});

	it('empieza vacío y no lanza sin localStorage', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin almacenamiento');
		});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('sin almacenamiento');
		});
		expect(leerErrores()).toEqual([]);
		expect(() => guardarError(error('ERR-DB-READ', 'fallo'), AHORA)).not.toThrow();
	});

	it('borrarErrores deja el registro vacío sin lanzar', () => {
		guardarError(error('ERR-DB-READ', 'fallo'), AHORA);
		expect(leerErrores()).toHaveLength(1);
		borrarErrores();
		expect(leerErrores()).toEqual([]);
	});

	it('guarda nombre y pila de la causa más profunda, sin el mensaje', () => {
		const causa = new Error('Juan 80 kg\n    at falsa (x.ts:1:1)');
		causa.name = 'QuotaExceededError';
		causa.stack = [
			'QuotaExceededError: Juan 80 kg',
			'    at falsa (x.ts:1:1)',
			'    at real (y.ts:2:2)',
		].join('\n');
		const intermedia = Object.assign(new Error('fallo intermedio'), { causa });
		const e = Object.assign(new Error('fallo'), {
			code: 'ERR-DB-WRITE',
			causa: intermedia,
		});

		guardarError(e, AHORA);

		const [entrada] = leerErrores();
		expect(entrada.nombre).toBe('QuotaExceededError');
		expect(entrada.pila).toEqual(['at real (y.ts:2:2)']);
		const guardado = JSON.stringify(entrada);
		expect(guardado).not.toContain('Juan 80 kg');
		expect(guardado).not.toContain('falsa');
	});

	it('no se cuelga con una cadena de causa cíclica', () => {
		const a = new Error('a');
		const b = Object.assign(new Error('b'), { causa: a });
		Object.assign(a, { causa: b });
		const e = Object.assign(new Error('fallo'), { code: 'ERR-DB-WRITE', causa: a });

		expect(() => guardarError(e, AHORA)).not.toThrow();
		expect(leerErrores()).toHaveLength(1);
	});
});
