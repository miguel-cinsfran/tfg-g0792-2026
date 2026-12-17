// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import paquete from '../../../package.json' with { type: 'json' };
import { armarReporte } from './reporte';
import type { ErrorGuardado } from './registro';

const AHORA = new Date(2026, 11, 17, 1, 1, 0).getTime();
const AGENTE =
	'Mozilla/5.0 (Linux; Android 16; sdk_gphone64_x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36';

function entrada(): ErrorGuardado {
	return {
		fecha: new Date(AHORA).toISOString(),
		version: paquete.version,
		codigo: 'ERR-DB-READ',
		ruta: '/config/datos',
		nombre: 'Error',
		pila: ['at leer (perfil.ts:12:20)'],
	};
}

describe('armarReporte', () => {
	it('lleva nombre de la app, versión, fecha en palabras y lo que pasó', () => {
		const texto = armarReporte('Se trabó al guardar', [entrada()], AHORA, AGENTE);
		expect(texto).toContain('Calistenia Accesible');
		expect(texto).toContain(paquete.version);
		expect(texto).toContain('Fecha: 17 de diciembre de 2026, 1:01');
		expect(texto).not.toContain(`Fecha: ${new Date(AHORA).toISOString()}`);
		expect(texto).toContain('Se trabó al guardar');
		expect(texto).toContain('ERR-DB-READ');
		expect(texto).toContain('/config/datos');
		expect(texto).toContain('at leer (perfil.ts:12:20)');
	});

	it('dice el modelo, la versión de Android y la vista web en llano', () => {
		const texto = armarReporte('', [], AHORA, AGENTE);
		expect(texto).toContain('Teléfono: Android 16, sdk_gphone64_x86_64. Vista web 133.');
		expect(texto).not.toContain(AGENTE);
	});

	it('quita el número de compilación que sigue al modelo', () => {
		const agente =
			'Mozilla/5.0 (Linux; Android 16; sdk_gphone64_x86_64 Build/BE2A.250530.026.F3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36';
		const texto = armarReporte('', [], AHORA, agente);
		expect(texto).toContain('Teléfono: Android 16, sdk_gphone64_x86_64. Vista web 133.');
		expect(texto).not.toContain('Build/');
	});

	it('con un agente de usuario que no tiene esa forma lo copia entero', () => {
		const raro = 'un agente raro';
		const texto = armarReporte('', [], AHORA, raro);
		expect(texto).toContain(`Teléfono: ${raro}`);
	});

	it('dice que no hay errores cuando el registro está vacío', () => {
		expect(armarReporte('', [], AHORA, AGENTE)).toContain('No hay errores guardados');
	});

	it('omite lo que pasó si la persona no escribió nada', () => {
		const texto = armarReporte('   ', [], AHORA, AGENTE);
		expect(texto).not.toContain('Descripción');
	});

	it('no copia el mensaje del error, aunque el texto lo mencione', () => {
		const texto = armarReporte('', [entrada()], AHORA, AGENTE);
		expect(texto).not.toContain('Juan 80 kg');
		expect(texto).not.toContain('Error: ');
	});

	it('es puro: mismo resultado con los mismos argumentos, sin leer almacenamiento', () => {
		const getItem = vi.spyOn(Storage.prototype, 'getItem');
		const a = armarReporte('fallo', [entrada()], AHORA, AGENTE);
		const b = armarReporte('fallo', [entrada()], AHORA, AGENTE);
		expect(a).toBe(b);
		expect(getItem).not.toHaveBeenCalled();
		getItem.mockRestore();
	});
});
