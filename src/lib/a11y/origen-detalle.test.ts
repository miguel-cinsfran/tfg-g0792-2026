// @vitest-environment jsdom
//
// Origen por lista (biblioteca, movimiento y progreso): guardar, leer y
// limpiar una no debe tocar a las otras.

import { describe, it, expect, beforeEach } from 'vitest';
import {
	registrarOrigenDetalle,
	leerOrigenDetalle,
	limpiarOrigenDetalle,
} from './origen-detalle.svelte';

describe('origen del detalle por lista', () => {
	beforeEach(() => {
		limpiarOrigenDetalle('biblioteca');
		limpiarOrigenDetalle('movimiento');
		limpiarOrigenDetalle('progreso');
	});

	it('cada lista guarda y lee su propio origen', () => {
		registrarOrigenDetalle('ej-A');
		registrarOrigenDetalle('sesion-B', 'progreso');

		expect(leerOrigenDetalle()).toBe('ej-A');
		expect(leerOrigenDetalle('progreso')).toBe('sesion-B');
	});

	it('una lista no lee el origen de la otra', () => {
		registrarOrigenDetalle('sesion-B', 'progreso');

		expect(leerOrigenDetalle('biblioteca')).toBeNull();
	});

	it('limpiar una lista deja intacta la otra', () => {
		registrarOrigenDetalle('ej-A');
		registrarOrigenDetalle('sesion-B', 'progreso');
		limpiarOrigenDetalle('progreso');

		expect(leerOrigenDetalle('progreso')).toBeNull();
		expect(leerOrigenDetalle()).toBe('ej-A');
	});

	it('movimiento guarda y limpia su propio origen sin tocar biblioteca', () => {
		registrarOrigenDetalle('PUSH_H');
		registrarOrigenDetalle('ej-004-push-h-flexion-estandar', 'movimiento');

		expect(leerOrigenDetalle('movimiento')).toBe('ej-004-push-h-flexion-estandar');
		limpiarOrigenDetalle('movimiento');
		expect(leerOrigenDetalle('movimiento')).toBeNull();
		expect(leerOrigenDetalle('biblioteca')).toBe('PUSH_H');
	});
});
