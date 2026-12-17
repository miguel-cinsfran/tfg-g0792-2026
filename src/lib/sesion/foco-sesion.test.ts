import { describe, it, expect } from 'vitest';
import { accionPrincipal, mostrarPausa, type EntradaFoco } from './foco-sesion';

function entrada(parcial: Partial<EntradaFoco>): EntradaFoco {
	return { modo: 'automatico', subvista: 'EJERCICIO', ...parcial };
}

describe('accionPrincipal: manual', () => {
	it('el título es la acción principal en el ejercicio y en el descanso', () => {
		expect(accionPrincipal(entrada({ modo: 'manual', subvista: 'EJERCICIO' }))).toBe('titulo');
		expect(accionPrincipal(entrada({ modo: 'manual', subvista: 'DESCANSO' }))).toBe('titulo');
	});

	it('no hay Pausar en manual en ninguna fase', () => {
		expect(mostrarPausa(entrada({ modo: 'manual', subvista: 'DESCANSO' }))).toBe(false);
		expect(mostrarPausa(entrada({ modo: 'manual', subvista: 'EJERCICIO' }))).toBe(false);
	});
});

describe('accionPrincipal: automático', () => {
	it('el ejercicio tiene Pausar desde el primer render, sin acción del piloto', () => {
		expect(accionPrincipal(entrada({ modo: 'automatico' }))).toBe('pausar');
		expect(mostrarPausa(entrada({ modo: 'automatico' }))).toBe(true);
	});

	it('el descanso tiene Pausar', () => {
		expect(accionPrincipal(entrada({ subvista: 'DESCANSO' }))).toBe('pausar');
	});
});

describe('accionPrincipal: corregir cantidad en el descanso', () => {
	it('la corrección enfoca el título en manual y en automático', () => {
		expect(accionPrincipal(entrada({ modo: 'manual', subvista: 'DESCANSO', corrigiendo: true }))).toBe('corregir');
		expect(accionPrincipal(entrada({ subvista: 'DESCANSO', corrigiendo: true }))).toBe('corregir');
	});

	it('sin corrección el descanso conserva su acción principal', () => {
		expect(accionPrincipal(entrada({ modo: 'manual', subvista: 'DESCANSO' }))).toBe('titulo');
		expect(accionPrincipal(entrada({ subvista: 'DESCANSO' }))).toBe('pausar');
	});
});

describe('accionPrincipal: fases que manejan su propio foco', () => {
	it('el reporte de dolor enfoca su título en cualquier modo', () => {
		expect(accionPrincipal(entrada({ subvista: 'DOLOR_ZONAS' }))).toBe('titulo');
		expect(accionPrincipal(entrada({ modo: 'manual', subvista: 'DOLOR_ZONAS' }))).toBe('titulo');
	});

	it('la pregunta de esfuerzo, la sustitución y el cierre no reciben foco desde la regla', () => {
		expect(accionPrincipal(entrada({ subvista: 'POST_SERIE' }))).toBeNull();
		expect(accionPrincipal(entrada({ subvista: 'DOLOR_SUSTITUTO' }))).toBeNull();
		expect(accionPrincipal(entrada({ subvista: 'CIERRE' }))).toBeNull();
	});
});
