import { describe, it, expect } from 'vitest';
import { CatalogoSchema } from './schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;

const ESPERADOS: Record<string, 'por-serie' | 'por-repeticion'> = {
	'ej-050-hinge-puente-una-pierna': 'por-serie',
	'ej-052-hinge-peso-muerto-una-pierna': 'por-serie',
	'ej-060-uni-zancada-estatica': 'por-serie',
	'ej-061-uni-subida-escalon': 'por-serie',
	'ej-062-uni-zancada-inversa': 'por-serie',
	'ej-063-uni-sentadilla-bulgara': 'por-serie',
	'ej-074-core-plancha-lateral-rodillas': 'por-serie',
	'ej-075-core-plancha-lateral': 'por-serie',
	'ej-073-core-extension-cruzada': 'por-repeticion',
};

describe('lados del catálogo real', () => {
	it('solo los nueve ejercicios de dos lados llevan el campo, con su valor', () => {
		const conLados = catalogo.filter((e) => e.lados !== undefined);
		expect(conLados.map((e) => e.id).sort()).toEqual(Object.keys(ESPERADOS).sort());
		for (const ejercicio of conLados) {
			expect(ejercicio.lados, ejercicio.id).toBe(ESPERADOS[ejercicio.id]);
		}
	});

	it('la última frase de ejecución de la estocada hacia atrás dice lo que hace la app', () => {
		const inversa = catalogo.find((e) => e.id === 'ej-062-uni-zancada-inversa');
		expect(inversa?.descripcion.ejecucion.at(-1)).toBe('Completa un lado y cambia.');
	});
});
