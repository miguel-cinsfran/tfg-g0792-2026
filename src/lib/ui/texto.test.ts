import { describe, it, expect } from 'vitest';
import { capitalizar, partirDato } from './texto';

describe('capitalizar', () => {
	it('sube la primera letra y no toca el resto', () => {
		expect(capitalizar('empuje horizontal')).toBe('Empuje horizontal');
	});

	it('cadena vacia queda vacia', () => {
		expect(capitalizar('')).toBe('');
	});

	it('respeta acentos iniciales', () => {
		expect(capitalizar('índice')).toBe('Índice');
	});
});

describe('partirDato', () => {
	it('parte en el primer dos puntos y sube la primera letra del valor', () => {
		expect(partirDato('Objetivo: Fuerza')).toEqual({
			nombre: 'Objetivo',
			valor: 'Fuerza',
		});
		expect(partirDato('Duración: hasta 30 minutos')).toEqual({
			nombre: 'Duración',
			valor: 'Hasta 30 minutos',
		});
	});

	it('conserva una segunda pareja de dos puntos dentro del valor', () => {
		expect(partirDato('Horario: 12:30')).toEqual({
			nombre: 'Horario',
			valor: '12:30',
		});
	});

	it('una frase sin dos puntos se devuelve entera', () => {
		const frase = 'Tu plan no incluye los ejercicios que involucran esas zonas.';
		expect(partirDato(frase)).toEqual({ nombre: '', valor: frase });
	});
});
