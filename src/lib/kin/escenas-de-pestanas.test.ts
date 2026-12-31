import { describe, it, expect } from 'vitest';
import {
	escenaDePerfil, escenaDeEjercicios, escenaDeProgreso,
} from './escenas-de-pestanas';
import {
	GESTOS_LECTURA, GESTOS_BALDOSAS, GESTOS_PERDIDO, GESTOS_CUERDA, idDeGesto,
} from '$lib/figuras/gestos-kin';
import {
	KIN_LECTURA_ID, KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_PERDIDO_ID, KIN_TRISTE_ID,
} from '$lib/figuras/poses-kin';
import { KIN_PESTANAS } from '$lib/mensajes/kin-pestanas';
import { POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { PATRONES } from '$lib/motor/schema';
import { memoriaDeKin, type MemoriaKin } from './memoria';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import { inicioSemana } from '$lib/motor/racha';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };
import type { EjercicioValidado } from '$lib/catalogo/schema';

const catalogo = (catalogoRaw as { ejercicios: EjercicioValidado[] }).ejercicios;
const LUNES = inicioSemana(AHORA);
const nombreDeEjercicio = (id: string): string | undefined =>
	catalogo.find((e) => e.id === id)?.nombre;

function memoria(overrides: Partial<MemoriaKin> = {}): MemoriaKin {
	return {
		...memoriaDeKin({
			perfil: perfilBase(),
			historial: [],
			ahora: AHORA,
			nombreDeEjercicio,
		}),
		nombre: 'Ana',
		ahora: AHORA,
		...overrides,
	};
}

function enSemana(antes: number, dia = 0): number {
	return new Date(new Date(LUNES).setDate(new Date(LUNES).getDate() - antes * 7 + dia))
		.setHours(12, 0, 0, 0);
}

describe('las escenas de Kin en las pestañas', () => {
	it('Perfil repasa la ficha con la hoja y dice los datos reales en orden', () => {
		const perfil = perfilBase({
			nombre: 'Ana',
			objetivo: 'fuerza',
			dias_semana: 4,
			duracion_sesion_min: 45,
			tiene_anclaje: false,
			zonas_dolor_preexistente: ['hombros', 'muñecas'],
		});
		const escena = escenaDePerfil(perfil, AHORA);
		expect(escena.clave).toBe('perfil');
		expect(escena.espera).toBe(KIN_LECTURA_ID);
		expect(escena.gestos).toBe(GESTOS_LECTURA);
		expect(escena.voz).toBe('kin-perfil');
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('lectura', 'recorrer'));
		expect(KIN_PESTANAS.perfil.saludo('Ana', AHORA)).toBe(escena.texto);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('lectura', 'asentir') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			['Hmmm… Elegiste entrenar fuerza, Ana: pocas repeticiones y descansos largos. A mí me gustan los descansos.', { tipo: 'gesto', id: idDeGesto('lectura', 'pensar') }],
			['Conque 4 días por semana, Ana. ¡Bueno, espero verte por aquí con frecuencia, entonces!', { tipo: 'gesto', id: idDeGesto('lectura', 'asentir') }],
			['Uy, hasta 45 minutos por sesión. A mí se me pasan volando.', { tipo: 'gesto', id: idDeGesto('lectura', 'acomodar') }],
			['Sin barra no te puedo poner ejercicios de tirar. Si consigues una, avísame en Configuración.', { tipo: 'gesto', id: idDeGesto('lectura', 'recorrer') }],
			['Hmmm… veo que tienes dolores en los hombros y las muñecas. No te pongo ejercicios que usen esas zonas, entonces.', { tipo: 'gesto', id: idDeGesto('lectura', 'rascar') }],
			['¿Cambió algo, Ana? Corrígelo en Configuración y lo uso desde la próxima sesión.', { tipo: 'gesto', id: idDeGesto('lectura', 'mostrar') }],
		]);
		expect(escenaDePerfil(perfil, AHORA).gestos).toBe(escena.gestos);
	});

	it('Perfil con una sola zona de dolor, con anclaje y objetivo de resistencia', () => {
		const escena = escenaDePerfil(perfilBase({
			nombre: 'Ana',
			objetivo: 'resistencia',
			zonas_dolor_preexistente: ['rodillas'],
			tiene_anclaje: true,
		}), AHORA);
		expect(escena.respuestas[0]!.texto).toBe(
			'Elegiste entrenar resistencia, Ana: muchas repeticiones y poco descanso. ¡Ya empecé a sudar!',
		);
		expect(escena.respuestas[3]!.texto).toBe(
			'Tienes dónde colgarte, así que también te pongo ejercicios de tirar.',
		);
		expect(escena.respuestas[4]!.texto).toBe(
			'Hmmm… veo que tienes dolores en las rodillas. No te pongo ejercicios que usen esa zona, entonces.',
		);
	});

	it('Ejercicios salta la cuerda y dice las variantes de cada cadena en orden', () => {
		const escena = escenaDeEjercicios({
			perfil: perfilBase({
				nombre: 'Ana',
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-001-push-h-flexion-pared' },
			}),
			estados: [],
			catalogo,
			nombre: 'Ana',
			ahora: AHORA,
			memoria: memoria(),
			primerEjercicio: 'Flexión en pared',
		});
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
		expect(escena.texto).toBe(KIN_PESTANAS.ejercicios.saludo('Ana', AHORA));
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('cuerda', 'saltar') });
		expect(escena.respuestas.length).toBe(PATRONES.length + 3);
		expect(new Set(escena.respuestas.map((r) => r.movimiento.tipo))).toEqual(new Set(['gesto']));
		const gestosCuerda = [...GESTOS_CUERDA, ...GESTOS_CUERDA, GESTOS_CUERDA[0]!];
		expect(escena.respuestas.map((r) => r.movimiento)).toEqual(
			[idDeGesto('cuerda', 'saltar'), idDeGesto('cuerda', 'en-un-pie'), ...gestosCuerda]
				.map((id) => ({ tipo: 'gesto', id })),
		);
		expect(escena.respuestas[0]!.texto).toBe('Iba por el salto cien… bueno, me perdí. Empiezo otra vez.');
		expect(escena.respuestas[1]!.texto).toBe('Todavía no hicimos ninguno, Ana. El primero va a ser flexión en pared.');
		expect(escena.respuestas[2]!.texto).toBe(
			'Para empujar hacia delante vamos por flexión en pared. Después sigue flexión inclinada en superficie firme.',
		);
		expect(escena.respuestas.filter((r) => r.texto.startsWith('En abdomen vamos por ')))
			.toHaveLength(2);
	});

	it('Ejercicios dice el ejercicio más hecho con sus series y las variantes última y en pausa', () => {
		const historial = [sesionBase({
			fecha: enSemana(0),
			ejercicios: [{
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				series_planificadas: 3,
				series_completadas: 3,
				reps_planificadas: 10,
				reps_reales: [10, 10, 10],
				rir_declarado: [null, null, null],
				zonas_dolor_reportadas: [],
			}],
		})];
		const base = {
			perfil: perfilBase({
				nombre: 'Ana',
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-001-push-h-flexion-pared' },
			}),
			catalogo,
			nombre: 'Ana',
			ahora: AHORA,
			primerEjercicio: '',
			memoria: memoriaDeKin({ perfil: perfilBase(), historial, ahora: AHORA, nombreDeEjercicio }),
		};
		const escena = escenaDeEjercicios({
			...base,
			estados: [{
				ejercicio_id: 'ej-002-push-h-flexion-inclinada',
				series_objetivo: 3,
				reps_objetivo: 10,
				bloqueado: true,
				razon_bloqueo: 'Dolor en muñecas',
				fecha_bloqueo: AHORA,
				fecha_revision: AHORA + 28 * DIA_MS,
				fecha_ultimo_uso: null,
			}],
		});
		expect(escena.respuestas[1]!.texto).toBe(
			'Lo que más hicimos hasta ahora es flexión en pared, Ana: 3 series.',
		);
		expect(escena.respuestas[2]!.texto).toBe(
			'Para empujar hacia delante vamos por flexión en pared.',
		);

		const ultima = escenaDeEjercicios({
			...base,
			estados: [],
			perfil: perfilBase({
				nombre: 'Ana',
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-004-push-h-flexion-estandar' },
			}),
		});
		expect(ultima.respuestas[2]!.texto).toBe(
			'Para empujar hacia delante ya llegamos al último, Ana: flexión estándar.',
		);
	});

	it('no nombra entre las variantes actuales un movimiento dejado fuera', () => {
		const fuera = escenaDeEjercicios({
			perfil: perfilBase({
				nombre: 'Ana',
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
				movimientos_fuera: ['ej-001-push-h-flexion-pared'],
			}),
			estados: [],
			catalogo,
			nombre: 'Ana',
			ahora: AHORA,
			memoria: null,
			primerEjercicio: '',
		});
		expect(fuera.respuestas.some((r) => r.texto.includes('vamos por flexión de rodillas'))).toBe(false);
		expect(fuera.respuestas.some((r) => r.texto.includes('Empujar hacia delante'))).toBe(false);
		expect(fuera.respuestas.some((r) => r.texto.includes('vamos por '))).toBe(true);
	});

	it('sin memoria ni primer ejercicio, cada movimiento pide un gesto que existe', () => {
		const escena = escenaDeEjercicios({
			perfil: perfilBase({ nombre: 'Ana' }),
			estados: [],
			catalogo,
			nombre: 'Ana',
			ahora: AHORA,
			memoria: null,
			primerEjercicio: '',
		});
		expect(escena.respuestas[0]!.movimiento).toEqual({
			tipo: 'gesto', id: idDeGesto('cuerda', 'saltar'),
		});
		const movimientos = escena.respuestas.slice(1);
		expect(movimientos.length).toBeGreaterThan(0);
		for (const [i, respuesta] of movimientos.entries()) {
			expect(respuesta.movimiento.tipo).toBe('gesto');
			if (respuesta.movimiento.tipo === 'gesto') {
				expect(POSICIONES_KIN[respuesta.movimiento.id], `respuesta ${i}`).toBeDefined();
			}
		}
		expect(movimientos[0]!.movimiento).toEqual({
			tipo: 'gesto', id: GESTOS_CUERDA[0]!,
		});
	});

	it('sin perfil o sin series ni plan, Ejercicios no dice datos que no existen', () => {
		for (const perfil of [null, undefined]) {
			const escena = escenaDeEjercicios({
				perfil, estados: [], catalogo, nombre: '', ahora: AHORA,
				memoria: null, primerEjercicio: '',
			});
			expect(escena.texto).toBe(KIN_PESTANAS.ejercicios.saludo('', AHORA));
			expect(escena.respuestas).toHaveLength(1);
		}
		const sinPlan = escenaDeEjercicios({
			perfil: perfilBase({ nombre: 'Ana' }), estados: [], catalogo,
			nombre: 'Ana', ahora: AHORA, memoria: memoria({ ejercicioMasHecho: null }), primerEjercicio: '',
		});
		expect(sinPlan.respuestas[1]!.texto).toMatch(/^(Para|En) /);
	});

	it('Progreso con racha dice las baldosas, el tiempo, el meta y el récord', () => {
		const m = memoria({ racha: 3, mejorRacha: 5, tiempoMinutos: 125, sesiones: 12, meta: 3, hechasSemana: 3, faltanSemana: 0 });
		const escena = escenaDeProgreso('conRacha', m);
		expect(escena.clave).toBe('conRacha');
		expect(escena.espera).toBe(KIN_DE_PIE_ID);
		expect(escena.gestos).toEqual(GESTOS_BALDOSAS.concat([
			idDeGesto('pie', 'musculos'), idDeGesto('pie', 'saltitos'), idDeGesto('pie', 'estirar'),
		]));
		expect(escena.voz).toBe('kin-progreso');
		expect(escena.pila).toBe(3);
		expect(escena.alEntrar).toBe(idDeGesto('baldosas', 'lejos'));
		expect(escena.texto).toBe('¡Ya van 3 semanas seguidas, Ana! Tengo una baldosa por cada una.');
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('baldosas', 'festejar') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			['¡Hey, Ana! ¿Sabías que llevamos 2 horas y 5 minutos entre todas las sesiones?', { tipo: 'gesto', id: idDeGesto('baldosas', 'lejos') }],
			['Si una semana no llegamos a 3 sesiones, me voy a tener que bajar y empezar otra vez.', { tipo: 'gesto', id: idDeGesto('baldosas', 'tantear') }],
			['¿Sabías que nuestro récord es de 5 semanas, Ana? Nos faltan 3 para pasarlo.', { tipo: 'gesto', id: idDeGesto('baldosas', 'festejar') }],
		]);
		expect(escenaDeProgreso('conRacha', memoria({ racha: 1, mejorRacha: 1 })).texto)
			.toBe('¡Primera semana completa, Ana! Por cada una pongo una baldosa y me subo.');
		expect(escenaDeProgreso('conRacha', memoria({ racha: 9, mejorRacha: 9, semanaCompleta: false })).texto)
			.toBe('¡9 semanas seguidas, Ana! No entran más baldosas, y ya me da un poco de vértigo. ¡Qué bueno!');
		expect(escenaDeProgreso('conRacha', memoria({ racha: 9, mejorRacha: 9, semanaCompleta: false })).respuestas[2]!.texto)
			.toBe('Este es nuestro récord, Ana. ¿Lo pasamos esta semana?');
		expect(escenaDeProgreso('conRacha', memoria({ racha: 3, mejorRacha: 3, semanaCompleta: true })).respuestas[2]!.texto)
			.toBe('Este es nuestro récord, Ana. ¿Lo pasamos la semana que viene?');
		expect(escenaDeProgreso('conRacha', memoria({ racha: 9, mejorRacha: 0 })).pila).toBe(6);
		expect(escenaDeProgreso('conRacha', m).gestos)
			.toBe(escenaDeProgreso('conRacha', memoria({ racha: 9, mejorRacha: 0 })).gestos);
	});

	it('Progreso con la racha cortada recuerda el corte, las sesiones y los días que quedan', () => {
		const escena = escenaDeProgreso('rachaPerdida', memoria({
			semanasDesdeCorte: 1, sesiones: 8, faltanSemana: 2, diasRestantes: 3,
		}));
		expect(escena.espera).toBe(KIN_TRISTE_ID);
		expect(escena.gestos).toEqual(GESTOS_PERDIDO.filter((id) => id !== idDeGesto('perdido', 'animarse')));
		expect(escena.voz).toBe('kin-triste');
		expect(escena.pila).toBe(0);
		expect(escena.alEntrar).toBe(idDeGesto('perdido', 'girar'));
		expect(escena.texto).toBe('Ana, ¿viste mis baldosas? Juraría que las dejé aquí.');
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('perdido', 'girar') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			['Ah, ya me acordé: la semana pasada no llegamos y se cortó la racha.', { tipo: 'gesto', id: idDeGesto('perdido', 'rascar') }],
			['Las 8 sesiones que hicimos siguen aquí, Ana. Esas no se borran. Eso sí, un poco de polvo sí que tienen…', { tipo: 'gesto', id: idDeGesto('perdido', 'buscar') }],
			['Con 2 sesiones más esta semana pongo la primera baldosa.', { tipo: 'gesto', id: idDeGesto('perdido', 'animarse') }],
		]);
		expect(escenaDeProgreso('rachaPerdida', memoria({ semanasDesdeCorte: 5 })).respuestas[0]!.texto)
			.toBe('Ah, ya me acordé: hace 5 semanas no llegamos y se cortó la racha.');
		expect(escenaDeProgreso('rachaPerdida', memoria({ faltanSemana: 1, diasRestantes: 2 })).respuestas[2]!.texto)
			.toBe('Con una sesión más esta semana pongo la primera baldosa.');
		const noAlcanza = escenaDeProgreso('rachaPerdida', memoria({ faltanSemana: 3, diasRestantes: 1 }));
		expect(noAlcanza.respuestas[2]!.texto)
			.toBe('Esta semana ya no llegamos, Ana. El lunes empezamos otra.');
		expect(noAlcanza.respuestas[2]!.movimiento)
			.toEqual({ tipo: 'gesto', id: idDeGesto('perdido', 'suspirar') });
	});

	it('Progreso sin racha todavía, sin sesiones y tras dolor dicen solo lo cierto', () => {
		const sinRacha = escenaDeProgreso('sinRachaAun', memoria({
			hechasSemana: 1, meta: 3, sesiones: 4, tiempoMinutos: 45,
		}));
		expect(sinRacha.espera).toBe(KIN_PERDIDO_ID);
		expect(sinRacha.texto).toBe('Todavía no tengo baldosas, Ana. Pongo la primera cuando completemos una semana.');
		expect(sinRacha.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			['Esta semana llevamos 1 de 3 sesiones, Ana.', { tipo: 'gesto', id: idDeGesto('perdido', 'girar') }],
			['Vaya, hasta ahora sumamos… hmm… ¡45 minutos de entrenamiento!', { tipo: 'gesto', id: idDeGesto('perdido', 'rascar') }],
		]);
		expect(sinRacha.gestos).toEqual([
			idDeGesto('perdido', 'girar'), idDeGesto('perdido', 'buscar'), idDeGesto('perdido', 'rascar'),
		]);
		expect(escenaDeProgreso('sinRachaAun', memoria({ sesiones: 0 })).respuestas).toHaveLength(1);

		const sinSesiones = escenaDeProgreso('sinSesiones', memoria({ sesiones: 0, hechasSemana: 0 }));
		expect(sinSesiones.espera).toBe(KIN_PERDIDO_ID);
		expect(sinSesiones.texto).toBe('Aquí voy a anotar cada sesión que hagamos, Ana. Por ahora no hay ninguna.');
		expect(sinSesiones.respuestas.map((r) => [r.texto, r.movimiento])).toEqual([
			['Estoy buscando baldosas. Voy a poner una por cada semana que completemos.', { tipo: 'gesto', id: idDeGesto('perdido', 'buscar') }],
			['¿Hacemos la primera sesión, Ana? El botón está justo después de mí.', { tipo: 'gesto', id: idDeGesto('perdido', 'animarse') }],
		]);
		expect(sinRacha.gestos).toBe(sinSesiones.gestos);
		for (const id of [...sinSesiones.gestos, ...sinSesiones.respuestas.map((r) =>
			r.movimiento.tipo === 'gesto' ? r.movimiento.id : '')]) {
			expect(id).not.toBe(idDeGesto('perdido', 'suspirar'));
			expect(id).not.toBe(idDeGesto('perdido', 'patear'));
			expect(id).not.toBe(idDeGesto('perdido', 'tambalear'));
		}

		const trasDolor = escenaDeProgreso('trasDolor', memoria());
		expect(trasDolor.espera).toBe(KIN_DE_PIE_ID);
		expect(trasDolor.gestos).toEqual([
			idDeGesto('pie', 'respirar'), idDeGesto('pie', 'peso'),
			idDeGesto('pie', 'mirar'), idDeGesto('pie', 'estirar'),
		]);
		expect(trasDolor.voz).toBe('kin-inicio');
		expect(trasDolor.alEntrar).toBe(idDeGesto('pie', 'respirar'));
		expect(trasDolor.texto).toBe('Las baldosas pueden esperar, Ana. Primero, que se te pase el dolor.');
		expect(trasDolor.respuestas.map((r) => r.texto)).toEqual([
			'Seguimos cuando puedas. Si el dolor no se va, consulta a un profesional.',
		]);
	});
});
