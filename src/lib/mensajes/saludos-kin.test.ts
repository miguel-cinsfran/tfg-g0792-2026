// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { respuestasDeKin } from './saludos-kin';

describe('respuestasDeKin', () => {
	it('en lista anuncia el primer ejercicio y después describe a Kin', () => {
		const respuestas = respuestasDeKin('lista', 'Flexión de rodillas');
		expect(respuestas).toEqual([
			{
				tema: 'ejercicio',
				texto: '¡Bueno! Este es el primer ejercicio que nos toca: Flexión de rodillas.',
			},
			{
				tema: 'vincha',
				texto: '¡Ah! Yo soy Kin. Tengo la cabeza grande y redonda, y una vincha naranja con dos cintas.',
			},
			{
				tema: 'lentes',
				texto: 'Por cierto, uso lentes oscuros, como los que usan muchas personas ciegas.',
			},
			{
				tema: 'ropa',
				texto: 'Y para entrenar me pongo camiseta naranja, y short y zapatillas azules.',
			},
		]);
	});

	it('en curso mantiene el ejercicio de la sesión y no repite el de la próxima', () => {
		expect(respuestasDeKin('en_curso', 'Sentadilla')).toEqual([
			{
				tema: 'ejercicio',
				texto: '¡Vamos! Nos quedamos en este ejercicio: Sentadilla.',
			},
			{
				tema: 'vincha',
				texto: '¡Ah! Yo soy Kin. Tengo la cabeza grande y redonda, y una vincha naranja con dos cintas.',
			},
			{
				tema: 'lentes',
				texto: 'Por cierto, uso lentes oscuros, como los que usan muchas personas ciegas.',
			},
			{
				tema: 'ropa',
				texto: 'Y para entrenar me pongo camiseta naranja, y short y zapatillas azules.',
			},
		]);
	});

	it('descansando dice que hoy ya entrenó y luego sigue con las otras respuestas', () => {
		expect(respuestasDeKin('descansando', '')).toEqual([
			{
				tema: 'ejercicio',
				texto: 'Hoy ya entrenamos, así que ahora me quedo aquí descansando.',
			},
			{
				tema: 'vincha',
				texto: '¡Ah! Yo soy Kin. Tengo la cabeza grande y redonda, y una vincha naranja con dos cintas.',
			},
			{
				tema: 'lentes',
				texto: 'Por cierto, uso lentes oscuros, como los que usan muchas personas ciegas.',
			},
			{
				tema: 'ropa',
				texto: 'Y para entrenar me pongo camiseta naranja, y short y zapatillas azules.',
			},
		]);
	});
});
