// @vitest-environment jsdom
// La elección de hacer la cantidad completa se guarda y vale solo para
// esa pausa.

import { beforeEach, describe, expect, it } from 'vitest';
import {
	avisoDeInicio,
	elegirCantidadCompleta,
	estaElegida,
	volverALaReducida,
	vueltaVigente,
} from './vuelta-elegida';
import { M } from '$lib/mensajes/ui';
import { VUELTA } from '$lib/mensajes/vuelta';
import { sesionBase } from '../../../tests/fixtures/sesion-base';

function dia(diasDesdeAhora: number): number {
	return new Date(2026, 5, 10 + diasDesdeAhora, 12, 0).getTime();
}

describe('vueltaVigente y elección guardada', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('sin elección devuelve la vuelta del motor', () => {
		const ultima = dia(-20);
		expect(vueltaVigente([sesionBase({ fecha: ultima })], dia(0))).toEqual({
			porcentaje: 50,
			dias: 20,
			semana: 1,
			ultimaAntes: ultima,
		});
		expect(estaElegida(ultima)).toBe(false);
	});

	it('elegir antes de volver sigue valiendo después de la primera sesión y no vale en otra pausa', () => {
		const antes = dia(-20);
		const historialAntes = [sesionBase({ id: 'a', fecha: antes })];
		expect(vueltaVigente(historialAntes, dia(0))?.ultimaAntes).toBe(antes);
		elegirCantidadCompleta(antes);
		expect(estaElegida(antes)).toBe(true);
		expect(vueltaVigente(historialAntes, dia(0))).toBeNull();

		const volvio = dia(0);
		const historialTrasVolver = [
			sesionBase({ id: 'b', fecha: volvio }),
			...historialAntes,
		];
		expect(vueltaVigente(historialTrasVolver, dia(3))).toBeNull();

		const otraPausaAntes = dia(10);
		const historialOtra = [
			sesionBase({ id: 'c', fecha: dia(30) }),
			sesionBase({ id: 'd', fecha: otraPausaAntes }),
			...historialTrasVolver,
		];
		expect(vueltaVigente(historialOtra, dia(30))).toEqual({
			porcentaje: 50,
			dias: 20,
			semana: 1,
			ultimaAntes: otraPausaAntes,
		});
	});

	it('volver a la reducida borra la elección', () => {
		const antes = dia(-20);
		elegirCantidadCompleta(antes);
		expect(vueltaVigente([sesionBase({ fecha: antes })], dia(0))).toBeNull();
		volverALaReducida();
		expect(estaElegida(antes)).toBe(false);
		expect(vueltaVigente([sesionBase({ fecha: antes })], dia(0))?.porcentaje).toBe(50);
	});
});

describe('avisoDeInicio', () => {
	it('prioriza faltan ejercicios, después revisión, después vuelta', () => {
		expect(avisoDeInicio(true, true, 50)).toBe(M.sesion.anuncioPatronesSinPool);
		expect(avisoDeInicio(false, true, 50)).toBe(M.sesion.avisoChequeo);
		expect(avisoDeInicio(false, false, 50)).toBe(VUELTA.avisoAlEmpezar(50));
		expect(avisoDeInicio(false, false, 70)).toBe(VUELTA.avisoAlEmpezar(70));
		expect(avisoDeInicio(false, false, null)).toBeNull();
	});
});
