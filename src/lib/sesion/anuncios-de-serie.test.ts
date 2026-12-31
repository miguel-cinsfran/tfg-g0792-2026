import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import {
	contarSeriesDeSesion,
	datosSiguientesDe,
	despuesDe,
	avisoAlEntrarDescanso,
	avisoDelDescanso,
	textoEnSerie,
	textoEnSerieSinNombre,
	type DatosSiguiente,
} from './anuncios-de-serie';
import type { SesionEnCurso } from '$lib/motor/schema';
import type { Unidad } from '$lib/mensajes/formato';
import { AHORA } from '../../../tests/fixtures/ahora';

function sesion(sobre: Partial<SesionEnCurso>): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: AHORA,
		plan: [],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		...sobre,
	};
}

function siguiente(sobre: Partial<DatosSiguiente> = {}): DatosSiguiente {
	return { nombre: 'Flexión estándar', serie: 2, total: 2, cantidad: 6, unidad: 'repeticiones', ...sobre };
}

describe('contarSeriesDeSesion', () => {
	it('suma las series de los ejercicios previos mas las ya hechas del actual', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 1,
			indice_serie: 1,
			ejecutados: [
				{ ejercicio_id: 'ej-a', series_planificadas: 3, series_completadas: 3, reps_planificadas: 10, reps_reales: [10, 10, 10], rir_declarado: [null, null, null], zonas_dolor_reportadas: [] },
				{ ejercicio_id: 'ej-b', series_planificadas: 2, series_completadas: 1, reps_planificadas: 10, reps_reales: [10], rir_declarado: [null], zonas_dolor_reportadas: [] },
			],
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 4, total: 5 });
	});

	it('sesion recien empezada: cero hechas y el total del plan', () => {
		const s = sesion({
			plan: [{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 0, total: 3 });
	});

	it('las hechas salen de la suma de completadas, no de los índices', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 1,
			indice_serie: 1,
			ejecutados: [
				{ ejercicio_id: 'ej-a', series_planificadas: 3, series_completadas: 2, reps_planificadas: 10, reps_reales: [10, 10], rir_declarado: [null, null], zonas_dolor_reportadas: [] },
				{ ejercicio_id: 'ej-b', series_planificadas: 2, series_completadas: 1, reps_planificadas: 10, reps_reales: [10], rir_declarado: [null], zonas_dolor_reportadas: [] },
			],
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 3, total: 5 });
	});
});

describe('texto en serie al reanudar', () => {
	it('primera serie de varias nombra las series y la cantidad', () => {
		expect(textoEnSerie(siguiente({ serie: 1, total: 3, cantidad: 10 }))).toBe(
			'Flexión estándar, 3 series de 10 repeticiones',
		);
	});

	it('con una sola serie usa el singular', () => {
		expect(textoEnSerie(siguiente({ serie: 1, total: 1, cantidad: 10 }))).toBe(
			'Flexión estándar, 1 serie de 10 repeticiones',
		);
	});

	it('una serie intermedia nombra la serie, el total y la cantidad', () => {
		expect(textoEnSerie(siguiente({ serie: 2, total: 3, cantidad: 10 }))).toBe(
			'Flexión estándar, serie 2 de 3, 10 repeticiones',
		);
	});

	it('en un ejercicio por tiempo dice sus segundos', () => {
		expect(textoEnSerie(siguiente({ serie: 2, total: 3, cantidad: 45, unidad: 'segundos' }))).toBe(
			'Flexión estándar, serie 2 de 3, 45 segundos',
		);
	});
});

describe('texto en serie sin nombre, para manual', () => {
	it('dice la serie y la cantidad, sin nombrar el ejercicio', () => {
		expect(textoEnSerieSinNombre(siguiente({ serie: 1, total: 2, cantidad: 20, unidad: 'segundos' }))).toBe(
			'Serie 1 de 2, 20 segundos',
		);
		expect(textoEnSerieSinNombre(siguiente({ serie: 2, total: 3, cantidad: 10 }))).toBe(
			'Serie 2 de 3, 10 repeticiones',
		);
	});
});

describe('aviso al entrar al descanso', () => {
	it('descanso de 60 s: dice la serie y el descanso', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 60, siguiente(), { cantidad: 10, indicada: 10, unidad: 'repeticiones' });
		expect(aviso).toBe('Serie 1 de 2 completada. Descansa 1 minuto.');
	});

	it('la cantidad ejecutada se dice cuando no es la indicada', () => {
		const aviso = avisoAlEntrarDescanso(1, 3, 90, siguiente(), {
			cantidad: 4, indicada: 10, unidad: 'repeticiones',
		});
		expect(aviso).toBe('Serie 1 de 3 completada, con 4 repeticiones. Descansa 1 minuto 30 segundos.');
	});

	it('descanso de 20 s: añade lo que sigue al aviso de entrada', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 20, siguiente(), { cantidad: 10, indicada: 10, unidad: 'repeticiones' });
		expect(aviso).toBe(
			'Serie 1 de 2 completada. Descansa 20 segundos. Después, serie 2 de 2, 6 repeticiones.',
		);
	});

	it('el descanso de transición de 30 s dice su duración y el ejercicio que viene', () => {
		const aviso = avisoAlEntrarDescanso(
			1, 2, 30,
			siguiente({ nombre: 'Remo', serie: 1, total: 2, cantidad: 8 }),
			{ cantidad: 10, indicada: 10, unidad: 'repeticiones' },
			true,
		);
		expect(aviso).toBe(
			'Serie 1 de 2 completada. Descansa 30 segundos. Después, Remo, 2 series de 8 repeticiones.',
		);
	});

	it('en un ejercicio por tiempo lo que sigue dice la duración', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 20, siguiente({ cantidad: 45, unidad: 'segundos' as Unidad }), { cantidad: 45, indicada: 45, unidad: 'segundos' });
		expect(aviso).toContain('Después, serie 2 de 2, 45 segundos.');
	});
});

describe('aviso del descanso segundo a segundo', () => {
	it('a los 40 s corridos de un descanso de 60 dice una vez lo que sigue', () => {
		expect(avisoDelDescanso(60, 20, 40, siguiente())).toBe(
			'Faltan 20 segundos. Después, serie 2 de 2, 6 repeticiones.',
		);
		expect(avisoDelDescanso(60, 20, 40, null)).toBeNull();
	});

	it('a los 50 s corridos dice la posición, y del 5 al 1 solo el número', () => {
		expect(avisoDelDescanso(60, 10, 50, siguiente())).toBe('Faltan 10 segundos. Ponte en posición.');
		expect([5, 4, 3, 2, 1].map((r) => avisoDelDescanso(60, r, 60 - r, siguiente()))).toEqual([
			'5', '4', '3', '2', '1',
		]);
	});

	it('antes de los 10 s corridos no dice nada, y el 15 corrido desapareció', () => {
		expect(avisoDelDescanso(60, 55, 5, siguiente())).toBeNull();
		expect(avisoDelDescanso(60, 45, 15, siguiente())).toBeNull();
	});

	it('en descansos largos conserva los múltiplos de 30', () => {
		expect(avisoDelDescanso(90, 60, 30, siguiente())).toBe('Falta 1 minuto');
		expect(avisoDelDescanso(90, 30, 60, siguiente())).toBe('Faltan 30 segundos');
	});
});

describe('lo que sigue en el descanso entre ejercicios', () => {
	const viene = siguiente({ nombre: 'Puente de glúteos', serie: 1, total: 2, cantidad: 12 });

	it('la primera serie nombra el ejercicio, las series y la cantidad', () => {
		expect(despuesDe(viene)).toBe('Después, Puente de glúteos, 2 series de 12 repeticiones.');
	});

	it('una serie intermedia conserva el texto del descanso entre series', () => {
		expect(despuesDe(siguiente({ serie: 2 }))).toBe('Después, serie 2 de 2, 6 repeticiones.');
	});

	it('la serie 2 de otro ejercicio nombra el ejercicio, no solo la serie', () => {
		const plancha = siguiente({
			nombre: 'Plancha abdominal', serie: 2, total: 2, cantidad: 12, unidad: 'segundos',
		});
		expect(despuesDe(plancha, true)).toBe(
			'Después, Plancha abdominal, serie 2 de 2, 12 segundos.',
		);
		const registro = { cantidad: 12, indicada: 12, unidad: 'segundos' as Unidad };
		expect(avisoAlEntrarDescanso(1, 2, 90, plancha, registro, true)).toContain(
			'Después, Plancha abdominal, serie 2 de 2, 12 segundos.',
		);
		expect(avisoDelDescanso(90, 20, 70, plancha, true)).toBe(
			'Faltan 20 segundos. Después, Plancha abdominal, serie 2 de 2, 12 segundos.',
		);
	});

	it('si la serie que viene es del mismo ejercicio sigue sin nombrarlo', () => {
		expect(despuesDe(siguiente({ serie: 2, cantidad: 4 }), false)).toBe(
			'Después, serie 2 de 2, 4 repeticiones.',
		);
	});

	it('al cerrar la vuelta de la pareja no dice «mismos músculos» entre core y empuje', () => {
		const flexion = siguiente({ nombre: 'Flexión en pared', serie: 2, total: 2, cantidad: 10 });
		const registro = { cantidad: 10, indicada: 10, unidad: 'repeticiones' as Unidad };
		const aviso = avisoAlEntrarDescanso(1, 2, 90, flexion, registro, true, false);
		expect(aviso).toBe(
			'Serie 1 de 2 completada. Descansa 1 minuto 30 segundos. Después, Flexión en pared, serie 2 de 2, 10 repeticiones.',
		);
	});

	it('dos ejercicios de empuje en bloques distintos sí dicen «mismos músculos»', () => {
		const fondo = siguiente({ nombre: 'Fondo', serie: 1, total: 2, cantidad: 10 });
		const registro = { cantidad: 10, indicada: 10, unidad: 'repeticiones' as Unidad };
		const aviso = avisoAlEntrarDescanso(2, 2, 90, fondo, registro, true, true);
		expect(aviso).toBe(
			'Serie 2 de 2 completada. Descansa 1 minuto 30 segundos. Después, Fondo, 2 series de 10 repeticiones. Trabaja los mismos músculos.',
		);
	});

	it('el aviso de entrada dice el nombre y por qué se descansa aunque el descanso sea largo', () => {
		const aviso = avisoAlEntrarDescanso(
			3, 3, 60, viene, { cantidad: 12, indicada: 12, unidad: 'repeticiones' }, true, true,
		);
		expect(aviso).toBe(
			'Serie 3 de 3 completada. Descansa 1 minuto. Después, Puente de glúteos, 2 series de 12 repeticiones. Trabaja los mismos músculos.',
		);
	});

	it('a falta de veinte segundos se repite sin la explicación', () => {
		expect(avisoDelDescanso(75, 20, 55, viene, true)).toBe(
			'Faltan 20 segundos. Después, Puente de glúteos, 2 series de 12 repeticiones.',
		);
	});

	it('antes de treinta corridos no repite lo que sigue, pero entre series sí', () => {
		expect(avisoDelDescanso(30, 20, 10, viene, true)).toBeNull();
		expect(avisoDelDescanso(30, 20, 10, viene)).toBe(
			'Faltan 20 segundos. Después, serie 1 de 2, 12 repeticiones.',
		);
	});

	it('con treinta corridos repite lo que sigue y con veintinueve no', () => {
		expect(avisoDelDescanso(50, 20, 30, viene, true)).toBe(
			'Faltan 20 segundos. Después, Puente de glúteos, 2 series de 12 repeticiones.',
		);
		expect(avisoDelDescanso(50, 20, 29, viene, true)).toBeNull();
	});

	it('si la frase no cabe solo dice el nombre del ejercicio', () => {
		const largo = siguiente({ nombre: 'Puente de glúteos con apoyo y una narración muy larga', serie: 1, total: 12, cantidad: 120 });
		expect(avisoDelDescanso(75, 20, 55, largo, true)).toBe(
			`Faltan 20 segundos. Después, ${largo.nombre}.`,
		);
	});
});

describe('cantidad por lado en las frases de la sesión', () => {
	const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;

	beforeEach(() => establecerCatalogo(catalogo));
	afterEach(() => establecerCatalogo([]));

	it('datosSiguientesDe marca por lado solo a los ocho ejercicios por serie', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-060-uni-zancada-estatica', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
			],
		});
		expect(datosSiguientesDe(s)).toEqual(expect.objectContaining({ porLado: true }));
		const plancha = sesion({
			plan: [
				{ ejercicio_id: 'ej-075-core-plancha-lateral', series: 2, reps_objetivo: 15, rir_objetivo: 2, descanso_segundos: 90 },
			],
		});
		expect(datosSiguientesDe(plancha)).toEqual(expect.objectContaining({ porLado: true, unidad: 'segundos' }));
		const cruzada = sesion({
			plan: [
				{ ejercicio_id: 'ej-073-core-extension-cruzada', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
			],
		});
		expect(datosSiguientesDe(cruzada)?.porLado).toBe(false);
	});

	it('el descanso, el modo manual y lo que sigue dicen la cantidad por lado', () => {
		const estocada = siguiente({ nombre: 'Estocada', cantidad: 8, porLado: true });
		expect(textoEnSerie(siguiente({ serie: 1, total: 3, cantidad: 8, porLado: true })))
			.toBe('Flexión estándar, 3 series de 8 repeticiones por lado');
		expect(textoEnSerieSinNombre(siguiente({ serie: 2, total: 3, cantidad: 8, porLado: true })))
			.toBe('Serie 2 de 3, 8 repeticiones por lado');
		expect(avisoAlEntrarDescanso(1, 2, 20, estocada, { cantidad: 8, indicada: 8, unidad: 'repeticiones' }))
			.toBe('Serie 1 de 2 completada. Descansa 20 segundos. Después, serie 2 de 2, 8 repeticiones por lado.');
		expect(avisoDelDescanso(60, 20, 40, estocada))
			.toBe('Faltan 20 segundos. Después, serie 2 de 2, 8 repeticiones por lado.');
		const plancha = siguiente({ nombre: 'Plancha lateral', cantidad: 15, unidad: 'segundos', porLado: true });
		expect(textoEnSerie(plancha)).toBe('Plancha lateral, serie 2 de 2, 15 segundos por lado');
	});
});
