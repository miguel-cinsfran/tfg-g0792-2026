// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
	vozKinActivada,
	establecerVozKin,
	volumenVozKin,
	establecerVolumenVozKin
} from './ajustes-kin';

beforeEach(() => {
	localStorage.clear();
});

describe('ajustes de la voz de Kin', () => {
	it('de fábrica está activada y a volumen 1', () => {
		expect(vozKinActivada()).toBe(true);
		expect(volumenVozKin()).toBe(1);
	});

	it('apagar y encender persiste sin tocar el interruptor de efectos', () => {
		localStorage.setItem('sonidos-activados', '0');
		establecerVozKin(false);
		expect(vozKinActivada()).toBe(false);
		expect(localStorage.getItem('voz-kin-activada')).toBe('0');
		expect(localStorage.getItem('sonidos-activados')).toBe('0');

		establecerVozKin(true);
		expect(vozKinActivada()).toBe(true);
		expect(localStorage.getItem('voz-kin-activada')).toBe('1');
	});

	it('el volumen persiste sin tocar el de efectos', () => {
		localStorage.setItem('volumen-efectos', '0.4');
		establecerVolumenVozKin(0.35);
		expect(volumenVozKin()).toBeCloseTo(0.35, 5);
		expect(localStorage.getItem('volumen-voz-kin')).toBe('0.35');
		expect(localStorage.getItem('volumen-efectos')).toBe('0.4');
	});

	it('acota fuera de rango y vuelve al valor de fábrica ante basura', () => {
		establecerVolumenVozKin(-1);
		expect(volumenVozKin()).toBe(0);
		establecerVolumenVozKin(2);
		expect(volumenVozKin()).toBe(1);

		localStorage.setItem('volumen-voz-kin', 'no-es-un-numero');
		expect(volumenVozKin()).toBe(1);
		localStorage.setItem('volumen-voz-kin', '-0.5');
		expect(volumenVozKin()).toBe(0);
	});
});
