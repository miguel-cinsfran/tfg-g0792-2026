// Reglas del peso opcional: vacío válido, escrito se valida con validarPeso.
// La única razón para cambiar este archivo son las reglas del peso.
import { describe, it, expect } from 'vitest';
import {
	armarParcheDatos,
	inputsDesdePerfil,
	validarDatosEditados,
	validarPeso,
	MENSAJE_PESO_INVALIDO
} from './validacion-datos';

describe('peso opcional', () => {
	it('vacío es válido', () => {
		expect(validarPeso('')).toBe(true);
	});

	it('solo espacios es válido', () => {
		expect(validarPeso('   ')).toBe(true);
	});

	it('"70" es válido', () => {
		expect(validarPeso('70')).toBe(true);
	});

	it('"66,8" es válido', () => {
		expect(validarPeso('66,8')).toBe(true);
	});

	it('"5" es inválido con el mensaje del peso', () => {
		expect(validarPeso('5')).toBe(false);
		const r = validarDatosEditados('Miguel', '30', '5', '');
		expect(r.valido).toBe(false);
		expect(r.errores.peso).toBe(MENSAJE_PESO_INVALIDO);
		expect(r.primerError).toBe('peso');
	});

	it('peso vacío en datos editados es válido', () => {
		const r = validarDatosEditados('Miguel', '30', '', '');
		expect(r.valido).toBe(true);
		expect(r.errores.peso).toBeNull();
	});

	it('peso vacío deja la clave en undefined para que Dexie la borre', () => {
		const parche = armarParcheDatos('Miguel', '30', '', '', 2026);
		expect(parche.peso_kg).toBeUndefined();
		expect('peso_kg' in parche).toBe(true);
	});

	it('peso escrito llega al parche como número', () => {
		const parche = armarParcheDatos('Miguel', '30', '66,8', '', 2026);
		expect(parche.peso_kg).toBe(66.8);
	});

	it('perfil sin peso pinta el campo vacío', () => {
		const inputs = inputsDesdePerfil(
			{ nombre: 'Miguel', anio_nacimiento: 1996 },
			2026
		);
		expect(inputs.peso).toBe('');
	});
});
