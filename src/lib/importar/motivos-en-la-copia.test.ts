// @vitest-environment jsdom
// Ida y vuelta real por la copia: los motivos y las decisiones salen,
// vuelven a entrar y se leen igual. Una copia vieja sin esos campos
// sigue siendo válida.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '$lib/db/db';
import { importarDatos, exportarDatos, validarExporte } from '$lib/importar/importar';
import { VERSION_EXPORTE } from '$lib/importar/schema';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA } from '../../../tests/fixtures/ahora';

const motivos = ['R-SEL-03', 'R-CAN-01', 'R-TIE-01'] as const;
const decisiones = [
	{ regla: 'R-DIV-03' as const },
	{ regla: 'R-ELE-08' as const, patron: 'PULL_V' as const },
];

function sesionConTrazabilidad() {
	return sesionBase({
		id: 'sesion-con-motivos',
		fecha: AHORA,
		ejercicios: [
			{
				ejercicio_id: 'ej-a',
				series_planificadas: 3,
				series_completadas: 3,
				reps_planificadas: 10,
				reps_reales: [10, 10, 10],
				rir_declarado: [3, 3, 3],
				zonas_dolor_reportadas: [],
				motivos: [...motivos],
			},
		],
		decisiones: [...decisiones],
	});
}

function copiaBase() {
	return {
		version: VERSION_EXPORTE,
		perfil: perfilBase(),
		estado_ejercicios: [],
		sesiones: [] as ReturnType<typeof sesionBase>[],
		historial_dolor: [],
	};
}

beforeEach(async () => {
	if (!db.isOpen()) await db.open();
});

afterEach(async () => {
	await Promise.all(db.tables.map((t) => t.clear()));
});

describe('motivos y decisiones en la copia', () => {
	it('exportar una sesión con motivos e importarla devuelve lo mismo', async () => {
		const sesion = sesionConTrazabilidad();
		await importarDatos({ ...copiaBase(), sesiones: [sesion] });

		const exporte = await exportarDatos();
		expect(exporte.sesiones[0].ejercicios[0].motivos).toEqual([...motivos]);
		expect(exporte.sesiones[0].decisiones).toEqual(decisiones);

		await db.sesiones.clear();
		await importarDatos(exporte);
		const reimportada = await db.sesiones.get(sesion.id);
		expect(reimportada).toEqual(sesion);
	});

	it('una copia sin los campos se importa igual', async () => {
		const vieja = sesionBase({ id: 'sesion-vieja', fecha: AHORA });
		expect(() => validarExporte({ ...copiaBase(), sesiones: [vieja] })).not.toThrow();
		await importarDatos({ ...copiaBase(), sesiones: [vieja] });
		const leida = await db.sesiones.get(vieja.id);
		expect(leida?.ejercicios).toEqual([]);
		expect(leida).not.toHaveProperty('decisiones');
	});

	it('un identificador de regla desconocido no entra en la copia', async () => {
		const rota = sesionConTrazabilidad();
		rota.decisiones = [{ regla: 'R-NO-EXISTE' as never }];
		await expect(importarDatos({ ...copiaBase(), sesiones: [rota] })).rejects.toMatchObject({
			code: 'ERR-IMPORT-INVALID',
		});
	});
});
