// Tests de importación/exportación (ADR-0003: Zod antes de escribir).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '$lib/db/db';
import { importarDatos, exportarDatos, validarExporte } from './importar';
import { mensajePara } from '$lib/errores/mensajes';
import { VERSION_EXPORTE } from './schema';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';

beforeEach(async () => {
	if (!db.isOpen()) await db.open();
});

afterEach(async () => {
	await Promise.all(db.tables.map((t) => t.clear()));
});

function exporteValido() {
	return {
		version: VERSION_EXPORTE,
		perfil: perfilBase(),
		estado_ejercicios: [],
		sesiones: [sesionBase({ id: 'sesion-import', fecha: 1000000 })],
		historial_dolor: [
			{ id: 'dolor-1', ejercicio_id: 'ej-001', zonas: ['hombros'], fecha: 1000000, estado: 'bloqueado' },
		],
	};
}

describe('validarExporte', () => {
	it('perfil con grupos_desde_base valida; sin el campo tambien (perfil viejo)', () => {
		expect(() =>
			validarExporte({
				...exporteValido(),
				perfil: { ...perfilBase(), grupos_desde_base: ['LEGS'] },
			}),
		).not.toThrow();
		expect(() => validarExporte(exporteValido())).not.toThrow();
	});
	it('version desconocida lanza ERR-IMPORT-VERSION', () => {
		expect(() => validarExporte({ ...exporteValido(), version: 99 })).toThrow(
			expect.objectContaining({ code: 'ERR-IMPORT-VERSION' }),
		);
	});

	// Un archivo sin campo de versión no es una copia de una versión
	// anterior: no es una copia de seguridad. Dos casos distintos, dos
	// mensajes distintos (el texto vive en lib/errores/mensajes.ts).
	it('sin campo de version lanza ERR-IMPORT-NO-BACKUP y muestra el mensaje nuevo', () => {
		const sinVersion = { perfil: null, estado_ejercicios: [], sesiones: [], historial_dolor: [] };
		expect(() => validarExporte(sinVersion)).toThrow(
			expect.objectContaining({ code: 'ERR-IMPORT-NO-BACKUP' }),
		);
		expect(mensajePara('ERR-IMPORT-NO-BACKUP')).toBe(
			'El archivo no es una copia de seguridad de la app. Elige el archivo creado con «Exportar tus datos».',
		);
	});

	it('version con forma no numerica lanza ERR-IMPORT-NO-BACKUP', () => {
		expect(() => validarExporte({ version: '1.0', perfil: null })).toThrow(
			expect.objectContaining({ code: 'ERR-IMPORT-NO-BACKUP' }),
		);
	});

	it('version numerica anterior sigue siendo ERR-IMPORT-VERSION con el mensaje de siempre', () => {
		expect(() => validarExporte({ ...exporteValido(), version: 0 })).toThrow(
			expect.objectContaining({ code: 'ERR-IMPORT-VERSION' }),
		);
		expect(mensajePara('ERR-IMPORT-VERSION')).toBe(
			'El archivo es de una versión anterior de la app. Exporta una copia nueva.',
		);
	});

	it('estructura invalida lanza ERR-IMPORT-INVALID sin escribir', async () => {
		const roto = { ...exporteValido(), sesiones: [{ id: 'x' }] };
		await expect(importarDatos(roto)).rejects.toMatchObject({ code: 'ERR-IMPORT-INVALID' });
		expect(await db.sesiones.count()).toBe(0);
	});

	it('lo que no es objeto lanza ERR-IMPORT-INVALID', () => {
		expect(() => validarExporte('no soy json valido')).toThrow(
			expect.objectContaining({ code: 'ERR-IMPORT-INVALID' }),
		);
	});
});

describe('importar y exportar (round-trip)', () => {
	it('importar reemplaza los cuatro almacenes y exportar devuelve lo mismo', async () => {
		// Dato preexistente que la importación debe pisar.
		await db.sesiones.put(sesionBase({ id: 'sesion-vieja', fecha: 500 }));

		const exporte = exporteValido();
		await importarDatos(exporte);

		expect(await db.sesiones.count()).toBe(1);
		expect((await db.sesiones.toArray())[0].id).toBe('sesion-import');
		expect((await db.perfil.get(1))?.nombre).toBe(perfilBase().nombre);
		expect(await db.historial_dolor.count()).toBe(1);

		const reExportado = await exportarDatos();
		expect(reExportado.version).toBe(VERSION_EXPORTE);
		expect(reExportado.sesiones).toHaveLength(1);
		expect(reExportado.perfil?.nombre).toBe(perfilBase().nombre);
		// El round-trip valida: lo exportado vuelve a pasar la importación.
		await importarDatos(reExportado);
	});

	it('importar conserva reintroduccion_sesiones_restantes con numero y con null', async () => {
		await importarDatos({
			...exporteValido(),
			estado_ejercicios: [
				estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: 2 }),
				estadoBase({ ejercicio_id: 'ej-b', reintroduccion_sesiones_restantes: null }),
			],
		});
		const estados = await db.estado_ejercicios.toArray();
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')?.reintroduccion_sesiones_restantes).toBe(2);
		expect(estados.find((e) => e.ejercicio_id === 'ej-b')?.reintroduccion_sesiones_restantes).toBeNull();
	});

	it('un respaldo viejo sin el campo se sigue importando', async () => {
		await importarDatos({
			...exporteValido(),
			estado_ejercicios: [estadoBase({ ejercicio_id: 'ej-viejo' })],
		});
		expect(await db.estado_ejercicios.count()).toBe(1);
		expect((await db.estado_ejercicios.toArray())[0].ejercicio_id).toBe('ej-viejo');
	});

	it('un respaldo sin peso_kg se importa y el perfil queda sin peso', async () => {
		const perfilSinPeso = { ...perfilBase() };
		delete perfilSinPeso.peso_kg;
		await importarDatos({ ...exporteValido(), perfil: perfilSinPeso });
		expect((await db.perfil.get(1))?.peso_kg).toBeUndefined();
	});

	it('un respaldo con peso_kg se importa igual que hoy', async () => {
		await importarDatos(exporteValido());
		expect((await db.perfil.get(1))?.peso_kg).toBe(perfilBase().peso_kg);
	});

	it('exportar sin perfil devuelve perfil null y eso re-importa limpio', async () => {
		const exporte = await exportarDatos();
		expect(exporte.perfil).toBeNull();
		await importarDatos(exporte);
		expect(await db.perfil.get(1)).toBeUndefined();
	});

	it('el movimiento dejado fuera viaja en la copia y vuelve igual', async () => {
		const fuera = ['ej-001-push-h-flexion-pared', 'ej-041-squat-sentadilla-silla'];
		await importarDatos({ ...exporteValido(), perfil: perfilBase({ movimientos_fuera: fuera }) });
		const copia = await exportarDatos();
		expect(copia.perfil?.movimientos_fuera).toEqual(fuera);
		await importarDatos(copia);
		expect((await db.perfil.get(1))?.movimientos_fuera).toEqual(fuera);
	});

	it('una copia sin el campo o con un id que no existe se sigue importando', async () => {
		const sinCampo = { ...perfilBase() };
		delete sinCampo.movimientos_fuera;
		await importarDatos({ ...exporteValido(), perfil: sinCampo });
		expect((await db.perfil.get(1))?.movimientos_fuera).toBeUndefined();

		await importarDatos({
			...exporteValido(),
			perfil: perfilBase({ movimientos_fuera: ['ej-no-existe'] }),
		});
		expect((await db.perfil.get(1))?.movimientos_fuera).toEqual(['ej-no-existe']);
	});

	it('los resultados de las pruebas viajan en la copia y vuelven iguales', async () => {
		const resultados = { PUSH: 12, LEGS: 20, CORE: 45 };
		await importarDatos({ ...exporteValido(), perfil: perfilBase({ resultados_prueba: resultados }) });
		const copia = await exportarDatos();
		expect(copia.perfil?.resultados_prueba).toEqual(resultados);
		await importarDatos(copia);
		expect((await db.perfil.get(1))?.resultados_prueba).toEqual(resultados);
	});

	it('una copia sin resultados_prueba se sigue importando y un valor fuera de rango se rechaza', async () => {
		const sinResultados = { ...perfilBase() };
		delete sinResultados.resultados_prueba;
		await importarDatos({ ...exporteValido(), perfil: sinResultados });
		expect((await db.perfil.get(1))?.resultados_prueba).toBeUndefined();

		await expect(
			importarDatos({
				...exporteValido(),
				perfil: perfilBase({ resultados_prueba: { PUSH: 301 } }),
			}),
		).rejects.toMatchObject({ code: 'ERR-IMPORT-INVALID' });
	});
});
