// @vitest-environment jsdom
//
// Exportar los datos con aviso: comparte la copia, anuncia el resultado y
// bloquea un segundo toque mientras la exportación sigue en curso.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { exportarConAviso } from './exportar-con-aviso';
import { CODIGO_LECTURA_FALLIDA, CODIGO_ESCRITURA_FALLIDA, mensajePara } from '$lib/errores/mensajes';
import { M } from '$lib/mensajes/ui';

const estado = vi.hoisted(() => ({
	exportarDatosMock: vi.fn(),
	manejarExportarMock: vi.fn(),
	avisarMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
}));

vi.mock('$lib/importar/importar', () => ({
	exportarDatos: (...args: unknown[]) => estado.exportarDatosMock(...args),
}));

vi.mock('$lib/importar/compartir', () => ({
	manejarExportar: (...args: unknown[]) => estado.manejarExportarMock(...args),
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estado.avisarMock(...args),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {},
	anunciarAssertive: (...args: unknown[]) => estado.anunciarAssertiveMock(...args),
}));

const COPIA = M.configuracion.indice.copiaGuardada;

describe('exportarConAviso', () => {
	beforeEach(() => {
		localStorage.clear();
		estado.exportarDatosMock.mockReset();
		estado.manejarExportarMock.mockReset();
		estado.avisarMock.mockReset();
		estado.anunciarAssertiveMock.mockReset();
		estado.manejarExportarMock.mockResolvedValue(undefined);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('reúne los datos, los comparte y avisa que la copia se guardó', async () => {
		const datos = { perfil: { nombre: 'Ada' }, sesiones: [] };
		estado.exportarDatosMock.mockResolvedValue(datos);

		const resultado = await exportarConAviso(CODIGO_LECTURA_FALLIDA, COPIA);

		expect(resultado).toBeNull();
		expect(estado.exportarDatosMock).toHaveBeenCalledOnce();
		expect(estado.manejarExportarMock).toHaveBeenCalledOnce();
		expect(estado.manejarExportarMock.mock.calls[0][0]).toBe(JSON.stringify(datos, null, 2));
		expect(estado.manejarExportarMock.mock.calls[0][1]).toBe('Ada');
		expect(estado.avisarMock).toHaveBeenCalledWith(COPIA, 'exito');
		expect(estado.anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	for (const codigo of [CODIGO_LECTURA_FALLIDA, CODIGO_ESCRITURA_FALLIDA]) {
		it(`con respaldo ${codigo} devuelve y anuncia el error de lectura o escritura`, async () => {
			estado.exportarDatosMock.mockRejectedValue(new Error('disco lleno'));

			const resultado = await exportarConAviso(codigo, COPIA);

			expect(resultado).toBe(mensajePara(codigo));
			expect(estado.anunciarAssertiveMock).toHaveBeenCalledOnce();
			expect(estado.anunciarAssertiveMock).toHaveBeenCalledWith(mensajePara(codigo));
			expect(estado.avisarMock).not.toHaveBeenCalled();
		});
	}

	it('respeta el código propio del error por encima del respaldo', async () => {
		estado.exportarDatosMock.mockRejectedValue({ code: 'ERR-IMPORT-INVALID' });

		const resultado = await exportarConAviso(CODIGO_LECTURA_FALLIDA, COPIA);

		expect(resultado).toBe(mensajePara('ERR-IMPORT-INVALID'));
		expect(estado.anunciarAssertiveMock).toHaveBeenCalledWith(mensajePara('ERR-IMPORT-INVALID'));
	});

	it('un segundo toque mientras exporta no junta ni comparte los datos dos veces', async () => {
		let resolver!: (datos: unknown) => void;
		estado.exportarDatosMock.mockImplementation(
			() => new Promise((res) => { resolver = res; })
		);

		const primera = exportarConAviso(CODIGO_LECTURA_FALLIDA, COPIA);
		const segunda = await exportarConAviso(CODIGO_ESCRITURA_FALLIDA, COPIA);

		expect(segunda).toBeNull();
		expect(estado.exportarDatosMock).toHaveBeenCalledOnce();

		resolver({ perfil: { nombre: 'Ada' } });
		expect(await primera).toBeNull();
		expect(estado.manejarExportarMock).toHaveBeenCalledOnce();
		expect(estado.avisarMock).toHaveBeenCalledOnce();
	});
});
