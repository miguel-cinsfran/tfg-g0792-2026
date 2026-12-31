import { describe, it, expect } from 'vitest';
import { enSegundoLado, espejoLateral, intercambiarMiembros } from './segundo-lado';
import { FIGURAS } from './figuras';

describe('el lado que muestra la figura', () => {
	it('solo está en el segundo lado cuando el piloto está cambiando o ya hizo el primer lado', () => {
		expect(enSegundoLado(null)).toBe(false);
		expect(enSegundoLado({ accion: 'preparar', restantes: 5, duracion: 10, enPausa: false, ciclo: 1, lado: 'primero' })).toBe(false);
		expect(enSegundoLado({ accion: 'ritmo', repeticion: 1, total: 6, enPausa: false, ciclo: 1, lado: 'primero' })).toBe(false);
		expect(enSegundoLado({ accion: 'cambio', restantes: 5, duracion: 5, enPausa: false, ciclo: 1 })).toBe(true);
		expect(enSegundoLado({ accion: 'cambio', restantes: 3, duracion: 5, enPausa: true, ciclo: 1 })).toBe(true);
		expect(enSegundoLado({ accion: 'sostener', restantes: 20, duracion: 30, enPausa: false, ciclo: 1, lado: 'segundo' })).toBe(true);
		expect(enSegundoLado({ accion: 'ritmo', repeticion: 3, total: 6, enPausa: true, ciclo: 1, lado: 'segundo' })).toBe(true);
		expect(enSegundoLado({ accion: 'arranque', restantes: 5, duracion: 5, enPausa: false, ciclo: 1, lado: 'segundo' })).toBe(true);
	});

	it('intercambia miembros en los ejercicios por lado salvo las planchas laterales y la extensión cruzada', () => {
		expect(intercambiarMiembros(undefined, true)).toBe(false);
		expect(intercambiarMiembros(FIGURAS['ej-060-uni-zancada-estatica'], false)).toBe(false);
		expect(intercambiarMiembros(FIGURAS['ej-060-uni-zancada-estatica'], true)).toBe(true);
		expect(intercambiarMiembros(FIGURAS['ej-075-core-plancha-lateral'], true)).toBe(false);
		expect(intercambiarMiembros(FIGURAS['ej-073-core-extension-cruzada'], true)).toBe(false);
	});

	it('el espejo de la plancha lateral se apoya en el centro horizontal del cuadro visto', () => {
		expect(espejoLateral(FIGURAS['ej-060-uni-zancada-estatica'], true, '0 0 100 100')).toBeUndefined();
		expect(espejoLateral(FIGURAS['ej-075-core-plancha-lateral'], false, '0 0 100 100')).toBeUndefined();
		expect(espejoLateral(FIGURAS['ej-075-core-plancha-lateral'], true, '0 0 100 100')).toBe('translate(100 0) scale(-1 1)');
		expect(espejoLateral(FIGURAS['ej-074-core-plancha-lateral-rodillas'], true, '10 20 60 70')).toBe('translate(80 0) scale(-1 1)');
	});
});
