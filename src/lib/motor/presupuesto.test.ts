// El estimador cuenta la sesión por bloques: una vuelta cuesta el trabajo
// de sus ejercicios, las transiciones entre ellos y un descanso del
// objetivo, salvo después de la última vuelta del último bloque. Sin bloque,
// cada ejercicio sigue costando sus series enteras.

import { describe, it, expect } from 'vitest';
import { duracionEstimada } from './presupuesto';
import type { ItemPlanConPrioridad } from './presupuesto';

function item(id: string, bloque: number | undefined, series = 3): ItemPlanConPrioridad {
	return {
		entry: {
			ejercicio_id: id,
			series,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 90,
			...(bloque === undefined ? {} : { bloque }),
		},
		prioridad: 'alta',
	};
}

describe('duracionEstimada por bloques', () => {
	it('una pareja cuesta menos que los mismos dos ejercicios en bloques separados', () => {
		const pareja = [item('a', 0), item('b', 0)];
		const separados = [item('a', 0), item('b', 1)];
		expect(duracionEstimada(pareja, 3, 0, undefined, 30)).toBeLessThan(
			duracionEstimada(separados, 3, 0, undefined, 30),
		);
	});

	it('cuenta una transición por pareja y un descanso por vuelta salvo la última', () => {
		// Cada vuelta: 30 + 30 de trabajo, 30 de transición y 90 de descanso,
		// salvo en la última, que es el final de la sesión.
		const pareja = [item('a', 0, 2), item('b', 0, 2)];
		expect(duracionEstimada(pareja, 3, 0, undefined, 30)).toBe(270);
	});

	it('sin bloque conserva la cuenta de siempre', () => {
		const items = [item('a', undefined), item('b', undefined)];
		// 6 series de (10 repeticiones x 3 s + 90 s de descanso), menos el último = 630 s.
		expect(duracionEstimada(items, 3, 0)).toBe(630);
	});

	it('el recorte y la estimación cuentan dos lados y el cambio', () => {
		const items = [item('por-serie', undefined, 2)];
		const medidaDe = (id: string) => ({
			unidad: 'repeticiones' as const,
			lados: id === 'por-serie' ? 'por-serie' as const : undefined,
		});
		// 2 series de (10 x 3 x 2 + 5 de cambio = 65 s), con 90 s de descanso entre ellas = 220 s.
		expect(duracionEstimada(items, 3, 0, medidaDe)).toBe(220);
	});
});
