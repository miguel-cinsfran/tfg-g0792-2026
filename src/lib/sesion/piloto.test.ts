import { describe, it, expect } from 'vitest';
import { decidirPiloto } from './piloto';
import type { EntradaPiloto } from './piloto';
import type { ModoSesion } from './ajustes-sesion';
import type { AjustesPiloto } from './piloto';
import type { Subvista } from './fases';

const AJUSTES = { segundosPorRepeticion: 3, segundosDePreparacion: 15 };

type Comunes = {
	modo?: ModoSesion;
	subvista?: Subvista;
	vieneDeDescanso?: boolean;
	trasPreparar?: boolean;
	ajustes?: AjustesPiloto;
};

function entrada(
	base: Comunes & ({ esPorTiempo: true; segundos?: number } | { esPorTiempo: false; repeticiones?: number }),
): EntradaPiloto {
	const modo = base.modo ?? 'automatico';
	const subvista = base.subvista ?? 'EJERCICIO';
	const vieneDeDescanso = base.vieneDeDescanso ?? false;
	const trasPreparar = base.trasPreparar ?? false;
	const ajustes = base.ajustes ?? AJUSTES;
	if (base.esPorTiempo) {
		return { modo, subvista, vieneDeDescanso, trasPreparar, ajustes, esPorTiempo: true, segundos: base.segundos ?? 30 };
	}
	return {
		modo,
		subvista,
		vieneDeDescanso,
		trasPreparar,
		ajustes,
		esPorTiempo: false,
		repeticiones: base.repeticiones ?? 10,
	};
}

describe('manual siempre nada', () => {
	it('primera serie por tiempo en EJERCICIO', () => {
		expect(entrada({ modo: 'manual', esPorTiempo: true })).toBeDefined();
		expect(decidirPiloto(entrada({ modo: 'manual', esPorTiempo: true }))).toEqual({
			tipo: 'nada',
		});
	});

	it('serie de repeticiones tras descanso en EJERCICIO', () => {
		expect(
			decidirPiloto(entrada({ modo: 'manual', esPorTiempo: false, vieneDeDescanso: true })),
		).toEqual({ tipo: 'nada' });
	});
});

describe('fuera de EJERCICIO siempre nada', () => {
	it('POST_SERIE, DESCANSO, DOLOR_ZONAS y CIERRE se contestan a mano', () => {
		for (const subvista of ['POST_SERIE', 'DESCANSO', 'DOLOR_ZONAS', 'CIERRE'] as const) {
			expect(
				decidirPiloto(entrada({ subvista, esPorTiempo: true })),
			).toEqual({ tipo: 'nada' });
			expect(
				decidirPiloto(
					entrada({ subvista, esPorTiempo: false, vieneDeDescanso: true }),
				),
			).toEqual({ tipo: 'nada' });
		}
	});
});

describe('automático en EJERCICIO', () => {
	it('primera serie prepara', () => {
		expect(
			decidirPiloto(entrada({ modo: 'automatico', esPorTiempo: true, segundos: 30 })),
		).toEqual({ tipo: 'preparar', segundos: 15 });
		expect(
			decidirPiloto(entrada({ modo: 'automatico', esPorTiempo: false, repeticiones: 10 })),
		).toEqual({ tipo: 'preparar', segundos: 15 });
	});

	it('tras descanso y por tiempo sostiene', () => {
		expect(
			decidirPiloto(
				entrada({ modo: 'automatico', esPorTiempo: true, segundos: 30, vieneDeDescanso: true }),
			),
		).toEqual({ tipo: 'sostener', segundos: 30 });
	});

	it('tras descanso y de repeticiones avanza a ritmo', () => {
		expect(
			decidirPiloto(
				entrada({
					modo: 'automatico',
					esPorTiempo: false,
					repeticiones: 10,
					vieneDeDescanso: true,
				}),
			),
		).toEqual({ tipo: 'ritmo', repeticiones: 10, segundosPorRepeticion: 3 });
	});

	it('tras preparar, las repeticiones también van a ritmo', () => {
		expect(
			decidirPiloto(
				entrada({ modo: 'automatico', esPorTiempo: true, segundos: 30, trasPreparar: true }),
			),
		).toEqual({ tipo: 'sostener', segundos: 30 });
		expect(
			decidirPiloto(
				entrada({
					modo: 'automatico',
					esPorTiempo: false,
					repeticiones: 8,
					trasPreparar: true,
				}),
			),
		).toEqual({ tipo: 'ritmo', repeticiones: 8, segundosPorRepeticion: 3 });
	});
});

describe('determinismo', () => {
	it('la misma entrada devuelve la misma acción', () => {
		const e = entrada({
			modo: 'automatico',
			esPorTiempo: false,
			repeticiones: 10,
			vieneDeDescanso: true,
		});
		expect(decidirPiloto(e)).toEqual(decidirPiloto(e));
	});
});
