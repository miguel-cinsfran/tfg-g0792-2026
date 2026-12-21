import { describe, it, expect } from 'vitest';
import {
	esRaizDePestana,
	esRutaConBarraDePestanas,
	RAICES_PESTANAS,
} from './barra-pestanas';

describe('esRutaConBarraDePestanas', () => {
	it('muestra la barra en la raiz /', () => {
		expect(esRutaConBarraDePestanas('/')).toBe(true);
	});

	it('muestra la barra en /biblioteca', () => {
		expect(esRutaConBarraDePestanas('/biblioteca')).toBe(true);
	});

	it('muestra la barra en /progreso', () => {
		expect(esRutaConBarraDePestanas('/progreso')).toBe(true);
	});

	it('muestra la barra en /perfil', () => {
		expect(esRutaConBarraDePestanas('/perfil')).toBe(true);
	});

	it('OCULTA la barra en /config (lista, no es pestana)', () => {
		expect(esRutaConBarraDePestanas('/config')).toBe(false);
	});

	it('OCULTA la barra en sub-rutas de /config', () => {
		expect(esRutaConBarraDePestanas('/config/objetivo')).toBe(false);
		expect(esRutaConBarraDePestanas('/config/borrar/confirmar')).toBe(false);
	});

	it('OCULTA la barra en /sesion', () => {
		expect(esRutaConBarraDePestanas('/sesion')).toBe(false);
	});

	it('OCULTA la barra en sub-rutas de /sesion', () => {
		// Cualquier sub-ruta que cuelgue de /sesion (no hay hoy, pero el
		// guard las cubre) también oculta la barra por consistencia.
		expect(esRutaConBarraDePestanas('/sesion/alguna-sub')).toBe(false);
	});

	it('OCULTA la barra en /onboarding (regla existente)', () => {
		expect(esRutaConBarraDePestanas('/onboarding')).toBe(false);
	});

	it('OCULTA la barra en /onboarding/disclaimer, /onboarding/evaluacion, etc.', () => {
		expect(esRutaConBarraDePestanas('/onboarding/disclaimer')).toBe(false);
		expect(esRutaConBarraDePestanas('/onboarding/evaluacion/push')).toBe(false);
		expect(esRutaConBarraDePestanas('/onboarding/resumen')).toBe(false);
	});

	it('OCULTA la barra en /ayuda (flujo lineal: se sale con atras)', () => {
		expect(esRutaConBarraDePestanas('/ayuda')).toBe(false);
	});
});

describe('esRaizDePestana', () => {
	it('la lista de raices es la misma que dibuja la barra', () => {
		expect(RAICES_PESTANAS).toEqual(['/', '/biblioteca', '/progreso', '/perfil']);
	});

	it('solo las cuatro raices, por comparacion exacta', () => {
		expect(esRaizDePestana('/')).toBe(true);
		expect(esRaizDePestana('/biblioteca')).toBe(true);
		expect(esRaizDePestana('/progreso')).toBe(true);
		expect(esRaizDePestana('/perfil')).toBe(true);
		expect(esRaizDePestana('/biblioteca/ej-001')).toBe(false);
		expect(esRaizDePestana('/progreso/s1')).toBe(false);
		expect(esRaizDePestana('/biblioteca/')).toBe(false);
		expect(esRaizDePestana('/config')).toBe(false);
	});
});
