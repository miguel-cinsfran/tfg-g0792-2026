import { describe, it, expect } from 'vitest';
import { obtenerVistaPrevia } from './vista-previa';
import type { Ejercicio } from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { popularCatalogo } from '$lib/catalogo/cargar';
import { obtenerCatalogo } from '$lib/catalogo/estado';

// Integración de la composición ALG-02 + ALG-03 + ALG-04 con el motor
// real: los unitarios de cada pieza viven en split.test.ts y
// generador.test.ts.

function catalogo(): Ejercicio[] {
	return [
		ejercicioBase({ id: 'ej-push-h', patron: 'PUSH_H' }),
		ejercicioBase({ id: 'ej-pull-h', patron: 'PULL_H', requiere_anclaje: true }),
		ejercicioBase({ id: 'ej-pull-v', patron: 'PULL_V', requiere_anclaje: true }),
		ejercicioBase({ id: 'ej-squat', patron: 'SQUAT' }),
		ejercicioBase({ id: 'ej-push-v', patron: 'PUSH_V' }),
		ejercicioBase({ id: 'ej-hinge', patron: 'HINGE' }),
		ejercicioBase({ id: 'ej-uni', patron: 'UNILATERAL' }),
		ejercicioBase({ id: 'ej-core-ae', patron: 'CORE', subpatron: 'ANTI_EXTENSION' }),
		ejercicioBase({ id: 'ej-core-ar', patron: 'CORE', subpatron: 'ANTI_ROTATION' }),
	];
}

describe('obtenerVistaPrevia (composicion)', () => {
	it('perfil principiante full body: la proxima sesion es FULL_BODY completa', () => {
		const v = obtenerVistaPrevia(perfilBase(), [], null, catalogo());
		expect(v.tipo).toBe('FULL_BODY');
		expect(v.plan).toHaveLength(6);
		expect(v.patrones_sin_pool).toEqual([]);
	});

	it('perfil intermedio de 4 dias alterna UPPER y LOWER segun la ultima sesion', () => {
		const perfil = perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4 });
		const sinPrevia = obtenerVistaPrevia(perfil, [], null, catalogo());
		expect(sinPrevia.tipo).toBe('UPPER');
		const trasUpper = obtenerVistaPrevia(
			perfil,
			[],
			sesionBase({ tipo: 'UPPER' }),
			catalogo(),
		);
		expect(trasUpper.tipo).toBe('LOWER');
		expect(trasUpper.patrones_sin_pool).toEqual([]);
	});

	it('propaga patrones_fuera_del_plan del generador (sin anclaje)', () => {
		const perfil = perfilBase({
			nivel_experiencia: 'intermedio',
			dias_semana: 4,
			tiene_anclaje: false,
		});
		const v = obtenerVistaPrevia(perfil, [], null, catalogo());
		expect(v.tipo).toBe('UPPER');
		expect(v.patrones_sin_pool).toEqual([]);
		expect(v.patrones_fuera_del_plan).toEqual(['PULL_H', 'PULL_V']);
	});

	it('es determinista de punta a punta', () => {
		const a = obtenerVistaPrevia(perfilBase(), [], null, catalogo());
		const b = obtenerVistaPrevia(perfilBase(), [], null, catalogo());
		expect(a).toEqual(b);
	});

	it('sin vuelta devuelve vuelta null y el plan completo', () => {
		const v = obtenerVistaPrevia(perfilBase(), [], null, catalogo());
		expect(v.vuelta).toBeNull();
	});

	it('abre las decisiones con la regla de división que fijó el tipo', () => {
		const principiante = obtenerVistaPrevia(perfilBase(), [], null, catalogo());
		expect(principiante.decisiones[0]).toEqual({ regla: 'R-DIV-01' });

		const intermedio = obtenerVistaPrevia(
			perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4 }),
			[], null, catalogo(),
		);
		expect(intermedio.decisiones[0]).toEqual({ regla: 'R-DIV-03' });
		expect(intermedio.decisiones[0].regla).not.toBe('R-DIV-04');

		const trasUpper = obtenerVistaPrevia(
			perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4 }),
			[], sesionBase({ tipo: 'UPPER' }), catalogo(),
		);
		expect(trasUpper.decisiones[0]).toEqual({ regla: 'R-DIV-04' });
	});

	it('las decisiones del generador siguen a la de división', () => {
		const v = obtenerVistaPrevia(
			perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4, tiene_anclaje: false }),
			[], null, catalogo(),
		);
		expect(v.decisiones).toContainEqual({ regla: 'R-DIV-03' });
		expect(v.decisiones).toContainEqual({ regla: 'R-ELE-08', patron: 'PULL_H' });
	});
});

describe('duración estimada de la vista previa', () => {
	it('hipertrofia intermedia de 3 días y 45 minutos estima la duración del plan recortado', () => {
		popularCatalogo(catalogoRaw);
		const perfil = perfilBase({ nivel_experiencia: 'intermedio', duracion_sesion_min: 45 });
		const v = obtenerVistaPrevia(perfil, [], null, [...obtenerCatalogo()]);
		expect(v.plan).toHaveLength(9);
		expect(v.duracionEstimadaSeg).toBe(2517);
		expect(Math.max(5, Math.round(v.duracionEstimadaSeg / 300) * 5)).toBe(40);
	});

	it('la estimación y el recorte cuentan los dos lados del catálogo real', () => {
		popularCatalogo(catalogoRaw);
		const perfil = perfilBase({ nivel_experiencia: 'intermedio', duracion_sesion_min: 45 });
		const real = [...obtenerCatalogo()];
		const sinLados = real.map((e) => (e.lados === undefined ? e : { ...e, lados: undefined }));
		const con = obtenerVistaPrevia(perfil, [], null, real);
		const sin = obtenerVistaPrevia(perfil, [], null, sinLados);
		expect(con.duracionEstimadaSeg).toBeGreaterThan(sin.duracionEstimadaSeg);
		expect(con.duracionEstimadaSeg).toBeLessThanOrEqual(45 * 60);
	});

	it('otro plan con minutos elegidos distintos da otra estimación calculada sobre el plan', () => {
		popularCatalogo(catalogoRaw);
		const perfil = perfilBase({ duracion_sesion_min: 15 });
		const v = obtenerVistaPrevia(perfil, [], null, [...obtenerCatalogo()]);
		expect(v.duracionEstimadaSeg).toBeLessThan(15 * 60);
		expect(v.duracionEstimadaSeg).toBeGreaterThan(0);
	});
});
