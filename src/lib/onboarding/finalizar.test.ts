// Tests de finalizar(estado, ahora): cierre del onboarding.
// ADR-0001: nunca Date.now() en tests; usar AHORA del fixture.
// ADR-0012: vecino al código, fake-indexeddb para integración con Dexie.

// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '$lib/db/db';
import { obtenerPerfil, guardarPerfil } from '$lib/db/perfil';
import { guardarEstado, obtenerEstado, cambiarVarianteActual } from '$lib/db/estado';
import { obtener, actualizar, reiniciar } from '$lib/onboarding/estado';
import { AHORA } from '../../../tests/fixtures/ahora';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { evaluarNivelInicial } from '$lib/motor/evaluacion';

import { finalizar } from './finalizar';
import { ID_BASE_PRUEBA } from '$lib/motor/variante-actual';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

beforeEach(async () => {
	if (!db.isOpen()) {
		await db.open();
	}
});

afterEach(async () => {
	await Promise.all(db.tables.map((t) => t.clear()));
	reiniciar();
});

describe('finalizar', () => {
	it('happy path con anclaje: persiste Perfil completo y reinicia estado', async () => {
		const estado = estadoOnboardingCompleto();
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.id).toBe(1);
		expect(perfil.nombre).toBe('Persona de prueba');
		expect(perfil.anio_nacimiento).toBe(1995);
		expect(perfil.peso_kg).toBe(70);
		expect(perfil.altura_cm).toBe(170);
		expect(perfil.disclaimer_aceptado).toBe(true);
		expect(perfil.fecha_aceptacion_disclaimer).toBe(AHORA);
		expect(perfil.objetivo).toBe('hipertrofia');
		expect(perfil.tiene_anclaje).toBe(true);
		expect(perfil.dias_semana).toBe(3);
		expect(perfil.duracion_sesion_min).toBe(30);
		expect(perfil.fecha_primera_sesion).toBeNull();
		expect(perfil.zonas_dolor_preexistente).toEqual([]);

		// Motor calcula nivel y split con los reps del fixture
		const resultadoMotor = evaluarNivelInicial(
			{
				reps_push: estado.reps_push!,
				reps_pull: estado.reps_pull!,
				reps_legs: estado.reps_legs!,
				segundos_core: estado.segundos_core!,
				tiene_anclaje: estado.tiene_anclaje!,
			},
			AHORA,
		);
		expect(perfil.nivel_experiencia).toBe(resultadoMotor.nivel_global);
		expect(perfil.evaluacion_por_patron).toEqual(resultadoMotor.evaluacion_por_patron);
		expect(perfil.ajuste_desbalance_activo).toEqual(resultadoMotor.ajuste_desbalance_activo);
		expect(perfil.fecha_evaluacion).toBe(AHORA);

		// Perfil también persiste en Dexie
		const persistido = await obtenerPerfil();
		expect(persistido).toEqual(perfil);

		// Estado en memoria fue reiniciado
		const estadoActual = obtener();
		expect(estadoActual.nombre).toBeNull();
		expect(estadoActual.reps_push).toBeNull();
	});

	it('sin mesa y reps_pull null: pasa 0 al motor y persiste reps_pull 0', async () => {
		const estado = estadoOnboardingCompleto({ tiene_anclaje: false, reps_pull: null });
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.tiene_anclaje).toBe(false);
		// El motor recibe reps_pull: 0; principiante con 0 reps
		const resultadoMotor = evaluarNivelInicial(
			{
				reps_push: estado.reps_push!,
				reps_pull: 0,
				reps_legs: estado.reps_legs!,
				segundos_core: estado.segundos_core!,
				tiene_anclaje: false,
			},
			AHORA,
		);
		expect(perfil.nivel_experiencia).toBe(resultadoMotor.nivel_global);
		expect(perfil.evaluacion_por_patron.PULL).toBe('principiante');
	});

	it('altura_cm null: key omitida del Perfil', async () => {
		const estado = estadoOnboardingCompleto({ altura_cm: null });
		const perfil = await finalizar(estado, AHORA);

		expect('altura_cm' in perfil).toBe(false);
	});

	it('peso_kg null: finaliza igual y key omitida del Perfil', async () => {
		const estado = estadoOnboardingCompleto({ peso_kg: null });
		const perfil = await finalizar(estado, AHORA);

		expect('peso_kg' in perfil).toBe(false);
	});

	it('con peso_kg: el Perfil conserva el peso', async () => {
		const estado = estadoOnboardingCompleto({ peso_kg: 70 });
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.peso_kg).toBe(70);
	});

	it('zonas_dolor_preexistente null: array vacio en Perfil', async () => {
		const estado = estadoOnboardingCompleto({ zonas_dolor_preexistente: null });
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.zonas_dolor_preexistente).toEqual([]);
	});

	it('fecha_aceptacion_disclaimer null: usa ahora como fallback', async () => {
		const estado = estadoOnboardingCompleto({ fecha_aceptacion_disclaimer: null });
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.fecha_aceptacion_disclaimer).toBe(AHORA);
	});

	it('campo requerido null lanza TypeError sin invocar motor', async () => {
		const estado = estadoOnboardingCompleto({ nombre: null });

		await expect(finalizar(estado, AHORA)).rejects.toThrow(TypeError);
	});

	it('guardarPerfil rechaza: ERR-DB-WRITE propaga sin reiniciar estado', async () => {
		const estado = estadoOnboardingCompleto();
		// Poblar el estado del módulo para verificar que no se reinicia
		actualizar(estado);

		// Forzar error en Dexie cerrando la conexion
		db.close();

		await expect(finalizar(estado, AHORA)).rejects.toMatchObject({
			code: 'ERR-DB-WRITE',
		});

		// Estado NO fue reiniciado
		const estadoActual = obtener();
		expect(estadoActual.nombre).toBe('Persona de prueba');
		expect(estadoActual.reps_push).toBe(15);

		// Reabrir para afterEach
		await db.open();
	});

	it('evaluacion incompleta lanza nombrando el campo (sin fluir como 0 al motor)', async () => {
		await expect(
			finalizar(estadoOnboardingCompleto({ reps_push: null }), AHORA),
		).rejects.toThrow('reps_push');
		await expect(
			finalizar(estadoOnboardingCompleto({ segundos_core: null }), AHORA),
		).rejects.toThrow('segundos_core');
		// Con mesa, reps_pull también es obligatorio (sin mesa cae a 0).
		await expect(
			finalizar(estadoOnboardingCompleto({ tiene_anclaje: true, reps_pull: null }), AHORA),
		).rejects.toThrow('reps_pull');
	});

	it('desbalance reportado cuando hay patron debil', async () => {
		// reps_push muy alto, reps_pull muy bajo → desbalance
		const estado = estadoOnboardingCompleto({
			reps_push: 30,
			reps_pull: 2,
			tiene_anclaje: true,
		});
		const perfil = await finalizar(estado, AHORA);

		expect(perfil.ajuste_desbalance_activo).not.toBeNull();
		expect(perfil.ajuste_desbalance_activo!.patron).toBe('PULL');
	});

	it('prueba en 0 entra en grupos_desde_base; con reps no entra', async () => {
		const cero = await finalizar(estadoOnboardingCompleto({ reps_legs: 0 }), AHORA);
		expect(cero.grupos_desde_base).toContain('LEGS');
		const cinco = await finalizar(estadoOnboardingCompleto({ reps_legs: 5 }), AHORA);
		expect(cinco.grupos_desde_base ?? []).not.toContain('LEGS');
	});

	it('sin anclaje y pull sin probar: PULL no entra en grupos_desde_base', async () => {
		const sinProbar = await finalizar(
			estadoOnboardingCompleto({ tiene_anclaje: false, reps_pull: null }),
			AHORA,
		);
		expect(sinProbar.grupos_desde_base ?? []).not.toContain('PULL');
		const cero = await finalizar(
			estadoOnboardingCompleto({ tiene_anclaje: true, reps_pull: 0 }),
			AHORA,
		);
		expect(cero.grupos_desde_base).toContain('PULL');
	});

	it('guarda la variante actual de las nueve cadenas según el nivel del alta', async () => {
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			const perfil = await finalizar(
				estadoOnboardingCompleto({
					reps_push: 10,
					reps_pull: 6,
					reps_legs: 20,
					segundos_core: 30,
				}),
				AHORA,
			);
			expect(Object.keys(perfil.variantes_actuales ?? {})).toHaveLength(9);
			expect(perfil.variantes_actuales?.['ej-001-push-h-flexion-pared']).toBe('ej-004-push-h-flexion-estandar');
			expect(perfil.variantes_actuales?.['ej-010-push-v-pike-inclinado']).toBe('ej-011-push-v-pike-estandar');
		} finally {
			establecerCatalogo([]);
		}
	});

	it('guardar una cantidad no cambia la variante actual', async () => {
		const base = 'ej-001-push-h-flexion-pared';
		const respaldo = 'ej-002-push-h-flexion-inclinada';
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			await guardarPerfil(perfilBase({ variantes_actuales: { [base]: base } }));
			await db.estado_ejercicios.put(estadoBase({ ejercicio_id: respaldo, reps_objetivo: 9 }));

			await guardarEstado(estadoBase({ ejercicio_id: respaldo, reps_objetivo: 12 }));

			expect((await obtenerEstado(respaldo))?.reps_objetivo).toBe(12);
			expect((await obtenerPerfil())?.variantes_actuales?.[base]).toBe(base);
		} finally {
			establecerCatalogo([]);
		}
	});

	it('cambiar de variante conserva el estado previo del destino', async () => {
		const base = 'ej-001-push-h-flexion-pared';
		const destino = 'ej-002-push-h-flexion-inclinada';
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			await guardarPerfil(perfilBase({ variantes_actuales: { [base]: base } }));
			await db.estado_ejercicios.put(estadoBase({ ejercicio_id: destino, reps_objetivo: 9 }));

			await cambiarVarianteActual(estadoBase({ ejercicio_id: destino, reps_objetivo: 12 }));

			expect((await obtenerPerfil())?.variantes_actuales?.[base]).toBe(destino);
			expect((await obtenerEstado(destino))?.reps_objetivo).toBe(9);
		} finally {
			establecerCatalogo([]);
		}
	});

	it('prueba salteada por dolor: vale 0, no exige respuesta ni entra en base', async () => {
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			const perfil = await finalizar(
				estadoOnboardingCompleto({ zonas_dolor_preexistente: ['muñecas'], reps_push: null }),
				AHORA,
			);
			expect(perfil.evaluacion_por_patron.PUSH).toBe('principiante');
			expect(perfil.grupos_desde_base ?? []).not.toContain('PUSH');
		} finally {
			establecerCatalogo([]);
		}
	});

	it('el objetivo baja la variante inicial de la cadena con prueba baja', async () => {
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			const perfil = await finalizar(
				estadoOnboardingCompleto({
					objetivo: 'resistencia',
					reps_push: 12,
					reps_pull: 6,
					reps_legs: 20,
					segundos_core: 25,
				}),
				AHORA,
			);
			expect(perfil.variantes_actuales?.[ID_BASE_PRUEBA.PUSH]).toBe('ej-003-push-h-flexion-rodillas');
			expect(perfil.variantes_actuales?.[ID_BASE_PRUEBA.CORE]).toBe('ej-071-core-plancha-rodillas');
			expect(perfil.variantes_actuales?.[ID_BASE_PRUEBA.PULL]).toBe('ej-021-pull-h-remo-rodillas');
		} finally {
			establecerCatalogo([]);
		}
	});

	it('sin barra y sin prueba de remo, esa cadena se queda como hoy', async () => {
		establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios);
		try {
			const perfil = await finalizar(
				estadoOnboardingCompleto({
					objetivo: 'resistencia',
					tiene_anclaje: false,
					reps_pull: null,
				}),
				AHORA,
			);
			expect(perfil.variantes_actuales?.[ID_BASE_PRUEBA.PULL]).toBe('ej-021-pull-h-remo-rodillas');
		} finally {
			establecerCatalogo([]);
		}
	});

	it('guarda el resultado de cada prueba respondida', async () => {
		const estado = estadoOnboardingCompleto({
			reps_push: 12,
			reps_pull: 8,
			reps_legs: 20,
			segundos_core: 45,
		});
		const perfil = await finalizar(estado, AHORA);
		expect(perfil.resultados_prueba).toEqual({ PUSH: 12, PULL: 8, LEGS: 20, CORE: 45 });
		expect((await obtenerPerfil())?.resultados_prueba).toEqual(perfil.resultados_prueba);
	});

	it('una prueba omitida no deja clave en resultados_prueba', async () => {
		const perfil = await finalizar(
			estadoOnboardingCompleto({ tiene_anclaje: false, reps_pull: null }),
			AHORA,
		);
		expect(perfil.resultados_prueba).toBeDefined();
		expect('PULL' in (perfil.resultados_prueba ?? {})).toBe(false);
	});

	it('sin barra, no guarda PULL aunque el estado conservara un resultado de remo', async () => {
		const perfil = await finalizar(
			estadoOnboardingCompleto({ tiene_anclaje: false, reps_pull: 10 }),
			AHORA,
		);
		expect(perfil.resultados_prueba).toEqual({ PUSH: 15, LEGS: 20, CORE: 45 });
		expect('PULL' in (perfil.resultados_prueba ?? {})).toBe(false);
	});
});
