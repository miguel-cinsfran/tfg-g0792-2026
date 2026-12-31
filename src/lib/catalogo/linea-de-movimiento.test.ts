// @vitest-environment jsdom
//
// Lo que resume la fila de un movimiento en la pestaña: la variante actual de
// cada cadena, el motivo cuando ninguna está en el plan y la cantidad sin perfil.

import { describe, it, expect } from 'vitest';
import { lineaDeMovimiento } from './linea-de-movimiento';
import { popularCatalogo } from './cargar';
import { obtenerCatalogo } from './estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import type { EstadoEjercicio } from '$lib/motor/schema';

popularCatalogo(catalogoRaw);
const catalogo = [...obtenerCatalogo()];

const PUSH_H = 'ej-001-push-h-flexion-pared';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';
const PLANCHA_RODILLAS = 'ej-071-core-plancha-rodillas';
const PLANCHA = 'ej-070-core-plancha';
const EXTENSION_CRZ = 'ej-073-core-extension-cruzada';
const PLANCHA_LATERAL = 'ej-075-core-plancha-lateral';

function bloqueo(ejercicio_id: string): EstadoEjercicio[] {
	return [{
		ejercicio_id,
		series_objetivo: 3,
		reps_objetivo: 8,
		bloqueado: true,
		razon_bloqueo: 'Dolor en rodillas',
		fecha_bloqueo: AHORA,
		fecha_revision: null,
		fecha_ultimo_uso: null,
	}];
}

describe('lineaDeMovimiento', () => {
	it('en el plan nombra la variante actual y elige su figura', () => {
		const perfil = perfilBase({ variantes_actuales: { [PUSH_H]: ESTANDAR } });

		expect(lineaDeMovimiento('PUSH_H', catalogo, perfil, [])).toEqual({
			texto: 'Variante actual: Flexión estándar',
			idFigura: ESTANDAR,
			candado: false,
		});
	});

	it('con dos cadenas en el plan nombra las dos con enlistar', () => {
		const perfil = perfilBase({
			variantes_actuales: {
				[PLANCHA_RODILLAS]: PLANCHA,
				[EXTENSION_CRZ]: PLANCHA_LATERAL,
			},
		});

		expect(lineaDeMovimiento('CORE', catalogo, perfil, [])).toEqual({
			texto: 'Variantes actuales: Plancha abdominal y Plancha lateral',
			idFigura: PLANCHA,
			candado: false,
		});
	});

	it('con una cadena fuera y otra dentro nombra solo la que está en el plan', () => {
		const perfil = perfilBase({
			variantes_actuales: { [PLANCHA_RODILLAS]: PLANCHA },
			movimientos_fuera: [EXTENSION_CRZ],
		});

		expect(lineaDeMovimiento('CORE', catalogo, perfil, [])).toEqual({
			texto: 'Variante actual: Plancha abdominal',
			idFigura: PLANCHA,
			candado: false,
		});
	});

	it('sin barra da el motivo de la primera cadena', () => {
		const perfil = perfilBase({ tiene_anclaje: false });

		expect(lineaDeMovimiento('PULL_H', catalogo, perfil, [])).toEqual({
			texto: 'Fuera de tu plan: requiere barra o anclaje',
			idFigura: 'ej-021-pull-h-remo-rodillas',
			candado: false,
		});
	});

	it('con dolor da la zona de la primera cadena', () => {
		const perfil = perfilBase({ zonas_dolor_preexistente: ['muñecas'] });

		expect(lineaDeMovimiento('PUSH_H', catalogo, perfil, [])).toEqual({
			texto: 'Fuera de tu plan: involucra muñecas',
			idFigura: PUSH_H,
			candado: false,
		});
	});

	it('dejado fuera dice la decisión', () => {
		const perfil = perfilBase({ movimientos_fuera: [PUSH_H] });

		expect(lineaDeMovimiento('PUSH_H', catalogo, perfil, [])).toEqual({
			texto: 'Fuera de tu plan por decisión tuya',
			idFigura: RODILLAS,
			candado: false,
		});
	});

	it('en pausa nombra la variante y pide candado', () => {
		const perfil = perfilBase({ variantes_actuales: { [PUSH_H]: RODILLAS } });

		expect(lineaDeMovimiento('PUSH_H', catalogo, perfil, bloqueo(RODILLAS))).toEqual({
			texto: 'En pausa por dolor: Flexión de rodillas',
			idFigura: RODILLAS,
			candado: true,
		});
	});

	it('sin perfil da la cantidad de ejercicios y sin candado', () => {
		expect(lineaDeMovimiento('PUSH_H', catalogo, null, [])).toEqual({
			texto: '4 ejercicios',
			idFigura: PUSH_H,
			candado: false,
		});
		expect(lineaDeMovimiento('CORE', catalogo, null, []).texto).toBe('6 ejercicios');
	});
});
