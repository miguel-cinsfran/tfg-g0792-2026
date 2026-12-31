import { describe, it, expect } from 'vitest';
import {
	escenaDePerfil, escenaDeEjercicios, escenaDeProgreso,
} from './escenas-de-pestanas';
import {
	GESTOS_LECTURA, GESTOS_BALDOSAS, GESTOS_PERDIDO, GESTOS_CUERDA, idDeGesto,
} from '$lib/figuras/gestos-kin';
import {
	KIN_LECTURA_ID, KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_PERDIDO_ID,
} from '$lib/figuras/poses-kin';
import { KIN_PESTANAS } from '$lib/mensajes/kin-pestanas';
import { M } from '$lib/mensajes/ui';
import { PATRONES } from '$lib/motor/schema';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };
import type { EjercicioValidado } from '$lib/catalogo/schema';

const catalogo = (catalogoRaw as { ejercicios: EjercicioValidado[] }).ejercicios;

describe('las escenas de Kin en las pestañas', () => {
	it('Perfil repasa la ficha con la hoja y asiente al volver', () => {
		const escena = escenaDePerfil();
		expect(escena.clave).toBe('perfil');
		expect(escena.espera).toBe(KIN_LECTURA_ID);
		expect(escena.gestos).toBe(GESTOS_LECTURA);
		expect(escena.voz).toBe('kin-perfil');
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('lectura', 'recorrer'));
		expect(escena.texto).toBe(KIN_PESTANAS.perfil.saludo);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('lectura', 'asentir') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			[KIN_PESTANAS.perfil.recorrer, { tipo: 'gesto', id: idDeGesto('lectura', 'recorrer') }],
			[KIN_PESTANAS.perfil.acercar, { tipo: 'gesto', id: idDeGesto('lectura', 'acercar') }],
			[KIN_PESTANAS.perfil.pensar, { tipo: 'gesto', id: idDeGesto('lectura', 'pensar') }],
		]);
		expect(escenaDePerfil().gestos).toBe(escena.gestos);
	});

	it('Ejercicios salta la cuerda, dice las variantes en orden y no demuestra ejercicios', () => {
		const escena = escenaDeEjercicios(perfilBase(), [], catalogo);
		expect(escena.clave).toBe('ejercicios');
		expect(escena.espera).toBe(KIN_CUERDA_ID);
		expect(escena.gestos).toBe(GESTOS_CUERDA);
		expect(escena.voz).toBe('kin-inicio');
		expect(escena.vocesPropias).toEqual({
			[idDeGesto('cuerda', 'saltar')]: 'kin-ejercicios',
			[idDeGesto('cuerda', 'en-un-pie')]: 'kin-ejercicios',
		});
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('cuerda', 'saltar'));
		expect(escena.texto).toBe(KIN_PESTANAS.ejercicios.saludo);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('cuerda', 'saltar') });
		expect(escena.respuestas).toHaveLength(PATRONES.length);
		expect(new Set(escena.respuestas.map((r) => r.movimiento.tipo))).toEqual(new Set(['gesto']));
		expect(escena.respuestas.map((r) => r.movimiento)).toEqual(
			GESTOS_CUERDA.concat(GESTOS_CUERDA.slice(0, PATRONES.length - GESTOS_CUERDA.length))
				.slice(0, PATRONES.length)
				.map((id) => ({ tipo: 'gesto', id })),
		);
		expect(escena.respuestas[0]?.texto).toBe('Empujar hacia delante: vamos por Flexión de rodillas.');
		expect(escena.respuestas.some((r) => r.texto.startsWith('Abdomen: vamos por '))).toBe(true);
		const base = escenaDeEjercicios(
			perfilBase({ variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-001-push-h-flexion-pared' } }),
			[],
			catalogo,
		);
		expect(base.respuestas[0]?.texto).toBe('Empujar hacia delante: vamos por Flexión en pared.');
		expect(escenaDeEjercicios(perfilBase(), [], catalogo).respuestas).toEqual(escena.respuestas);
	});

	it('sin perfil o mientras carga, Ejercicios dice solo la primera frase', () => {
		for (const perfil of [null, undefined]) {
			const escena = escenaDeEjercicios(perfil, [], catalogo);
			expect(escena.texto).toBe(KIN_PESTANAS.ejercicios.saludo);
			expect(escena.respuestas).toEqual([]);
		}
	});

	it('Progreso con racha se sube a la pila de hasta seis baldosas y festeja al volver', () => {
		const gestosEsperados = [
			...GESTOS_BALDOSAS,
			idDeGesto('pie', 'musculos'),
			idDeGesto('pie', 'saltitos'),
			idDeGesto('pie', 'estirar'),
		];
		const escena = escenaDeProgreso('conRacha', { racha: 3, mejorRacha: 5 });
		expect(escena.clave).toBe('conRacha');
		expect(escena.espera).toBe(KIN_DE_PIE_ID);
		expect(escena.gestos).toEqual(gestosEsperados);
		expect(escena.voz).toBe('kin-progreso');
		expect(escena.pila).toBe(3);
		expect(escena.alEntrar).toBe(idDeGesto('baldosas', 'lejos'));
		expect(escena.texto).toBe(KIN_PESTANAS.progreso.conRacha.saludo(3));
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('baldosas', 'festejar') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			[KIN_PESTANAS.progreso.conRacha.lejos, { tipo: 'gesto', id: idDeGesto('baldosas', 'lejos') }],
			[KIN_PESTANAS.progreso.conRacha.tantear, { tipo: 'gesto', id: idDeGesto('baldosas', 'tantear') }],
			[KIN_PESTANAS.progreso.conRacha.festejar(5), { tipo: 'gesto', id: idDeGesto('baldosas', 'festejar') }],
		]);
		expect(escenaDeProgreso('conRacha', { racha: 9, mejorRacha: 0 }).pila).toBe(6);
		expect(escenaDeProgreso('conRacha', { racha: 9, mejorRacha: 0 }).texto)
			.toBe(KIN_PESTANAS.progreso.conRacha.saludo(9));
		expect(escenaDeProgreso('conRacha', { racha: 1, mejorRacha: 0 }).pila).toBe(1);
		expect(escenaDeProgreso('conRacha', { racha: 3, mejorRacha: 5 }).gestos)
			.toBe(escenaDeProgreso('conRacha', { racha: 9, mejorRacha: 0 }).gestos);
	});

	it('Progreso con la racha cortada da vueltas, suspira, busca y se anima', () => {
		const escena = escenaDeProgreso('rachaPerdida', { racha: 0, mejorRacha: 4 });
		expect(escena.espera).toBe(KIN_PERDIDO_ID);
		expect(escena.gestos).toEqual(GESTOS_PERDIDO.filter((id) => id !== idDeGesto('perdido', 'animarse')));
		expect(escena.voz).toBe('kin-triste');
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('perdido', 'girar'));
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('perdido', 'girar') });
		expect(escena.respuestas.map((r) => r.movimiento)).toEqual([
			{ tipo: 'gesto', id: idDeGesto('perdido', 'suspirar') },
			{ tipo: 'gesto', id: idDeGesto('perdido', 'buscar') },
			{ tipo: 'gesto', id: idDeGesto('perdido', 'animarse') },
		]);
	});

	it('sin sesiones y sin racha aun buscan baldosas sin suspirar, patear ni tambalear', () => {
		const gestos = [
			idDeGesto('perdido', 'girar'),
			idDeGesto('perdido', 'buscar'),
			idDeGesto('perdido', 'rascar'),
		];
		const sinRacha = escenaDeProgreso('sinRachaAun', { racha: 0, mejorRacha: 0 });
		const sinSesiones = escenaDeProgreso('sinSesiones', { racha: 0, mejorRacha: 0 });
		for (const escena of [sinRacha, sinSesiones]) {
			expect(escena.espera).toBe(KIN_PERDIDO_ID);
			expect(escena.gestos).toEqual(gestos);
			expect(escena.voz).toBe('kin-inicio');
			expect(escena.pila).toBe(0);
			expect(escena.alEntrar).toBe(idDeGesto('perdido', 'buscar'));
			expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('perdido', 'buscar') });
			for (const id of [...escena.gestos, escena.saludo.id, ...escena.respuestas.map((r) =>
				r.movimiento.tipo === 'gesto' ? r.movimiento.id : '')]) {
				expect(id).not.toBe(idDeGesto('perdido', 'suspirar'));
				expect(id).not.toBe(idDeGesto('perdido', 'patear'));
				expect(id).not.toBe(idDeGesto('perdido', 'tambalear'));
			}
		}
		expect(sinRacha.texto).toBe(KIN_PESTANAS.progreso.sinRachaAun.saludo);
		expect(sinSesiones.texto).toBe(M.progreso.sinSesiones);
		expect(sinRacha.gestos).toBe(sinSesiones.gestos);
	});

	it('tras dolor está tranquilo de pie, sin tristeza ni apuro', () => {
		const escena = escenaDeProgreso('trasDolor', { racha: 0, mejorRacha: 3 });
		expect(escena.espera).toBe(KIN_DE_PIE_ID);
		expect(escena.gestos).toEqual([
			idDeGesto('pie', 'respirar'),
			idDeGesto('pie', 'peso'),
			idDeGesto('pie', 'mirar'),
			idDeGesto('pie', 'estirar'),
		]);
		expect(escena.voz).toBe('kin-inicio');
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('pie', 'respirar'));
		expect(escena.texto).toBe(KIN_PESTANAS.progreso.trasDolor.saludo);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('pie', 'respirar') });
		expect(escena.respuestas.map((r) => r.movimiento)).toEqual([
			{ tipo: 'gesto', id: idDeGesto('pie', 'saludar') },
		]);
	});
});
