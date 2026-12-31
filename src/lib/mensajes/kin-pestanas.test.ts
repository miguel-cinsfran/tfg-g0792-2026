import { describe, it, expect } from 'vitest';
import { KIN_PESTANAS } from './kin-pestanas';
import { AHORA } from '../../../tests/fixtures/ahora';

const MANANA = AHORA + 86_400_000;

describe('las frases de Kin en las pestañas', () => {
	it('en Perfil saluda por día y dice los datos de la ficha', () => {
		expect([KIN_PESTANAS.perfil.saludo('Ana', AHORA), KIN_PESTANAS.perfil.saludo('Ana', MANANA)])
			.toContain('¡Justo estaba leyendo tu ficha, Ana! La uso para preparar cada sesión.');
		expect([KIN_PESTANAS.perfil.saludo('Ana', AHORA), KIN_PESTANAS.perfil.saludo('Ana', MANANA)])
			.toContain('Aquí tengo todo lo que me dijiste, Ana. Completo y seguro en mis manos.');
		expect(KIN_PESTANAS.perfil.objetivo('hipertrofia', 'Ana')).toBe(
			'Hmmm… Elegiste ganar masa muscular, Ana. Yo ya estoy practicando la pose para la selfie frente al espejo.',
		);
		expect(KIN_PESTANAS.perfil.dias(3, '')).toBe(
			'Conque 3 días por semana. ¡Bueno, espero verte por aquí con frecuencia, entonces!',
		);
		expect(KIN_PESTANAS.perfil.duracion(20)).toBe('Uy, hasta 20 minutos por sesión. A mí se me pasan volando.');
		expect(KIN_PESTANAS.perfil.anclaje(true)).toBe('Tienes dónde colgarte, así que también te pongo ejercicios de tirar.');
		expect(KIN_PESTANAS.perfil.zonas(['hombros', 'muñecas'])).toBe(
			'Hmmm… veo que tienes dolores en los hombros y las muñecas. No te pongo ejercicios que usen esas zonas, entonces.',
		);
		expect(KIN_PESTANAS.perfil.zonas(['cadera'])).toBe(
			'Hmmm… veo que tienes dolores en la cadera. No te pongo ejercicios que usen esa zona, entonces.',
		);
		expect(KIN_PESTANAS.perfil.cambiar('   ')).toBe(
			'¿Cambió algo? Corrígelo aquí mismo y lo uso desde la próxima sesión.',
		);
	});

	it('en Ejercicios saluda por día y dice la variante con sus tres formas', () => {
		expect([KIN_PESTANAS.ejercicios.saludo('Ana', AHORA), KIN_PESTANAS.ejercicios.saludo('Ana', MANANA)])
			.toContain('¿Qué ejercicio quieres ver, Ana? Yo mientras sigo saltando la cuerda, que si no me atrofio.');
		expect([KIN_PESTANAS.ejercicios.saludo('Ana', AHORA), KIN_PESTANAS.ejercicios.saludo('Ana', MANANA)])
			.toContain('Entra en el que quieras, Ana, y te muestro cómo se hace.');
		expect(KIN_PESTANAS.ejercicios.masHecho('flexión en pared', 3, 'Ana')).toBe(
			'Lo que más hicimos hasta ahora es flexión en pared, Ana: 3 series.',
		);
		expect(KIN_PESTANAS.ejercicios.masHecho('flexión en pared', 1, '')).toBe(
			'Lo que más hicimos hasta ahora es flexión en pared: una serie.',
		);
		expect(KIN_PESTANAS.ejercicios.primero('flexión en pared', 'Ana')).toBe(
			'Todavía no hicimos ninguno, Ana. El primero va a ser flexión en pared.',
		);
		expect(KIN_PESTANAS.ejercicios.variantes('Para empujar hacia delante', 'flexión en pared', 'Ana', {
			nombre: 'flexión inclinada en superficie firme',
			esSiguiente: true,
		})).toBe('Para empujar hacia delante vamos por flexión en pared. Después sigue flexión inclinada en superficie firme.');
		expect(KIN_PESTANAS.ejercicios.variantes('En abdomen', 'plancha de rodillas', 'Ana', undefined)).toBe(
			'En abdomen ya llegamos al último, Ana: plancha de rodillas.',
		);
		expect(KIN_PESTANAS.ejercicios.variantes('En abdomen', 'plancha de rodillas', 'Ana', {
			nombre: 'plancha abdominal',
			esSiguiente: false,
		})).toBe('En abdomen vamos por plancha de rodillas.');
	});

	it('en Progreso con racha dice el tiempo, la meta y el récord', () => {
		const frase = KIN_PESTANAS.progreso.conRacha;
		expect(frase.saludo(1, 'Ana')).toBe('¡Primera semana completa, Ana! Por cada una pongo un escalón y me subo.');
		expect(frase.saludo(3, 'Ana')).toBe('¡Ya van 3 semanas seguidas, Ana! Tengo un escalón por cada una.');
		expect(frase.saludo(9, 'Ana')).toBe(
			'¡9 semanas seguidas, Ana! No entran más escalones, y ya me da un poco de vértigo. ¡Qué bueno!',
		);
		expect(frase.lejos('2 horas y 5 minutos', 'Ana')).toBe('¡Hey, Ana! ¿Sabías que llevamos 2 horas y 5 minutos entre todas las sesiones?');
		expect(frase.tantear(3)).toBe('Si una semana no llegamos a 3 días, me voy a tener que bajar y empezar otra vez.');
		expect(frase.festejar(3, 5, 'Ana', true)).toBe('¿Sabías que nuestro récord es de 5 semanas, Ana? Nos faltan 3 para pasarlo.');
		expect(frase.festejar(3, 3, 'Ana', false)).toBe('Este es nuestro récord, Ana. ¿Lo pasamos esta semana?');
		expect(frase.festejar(3, 3, 'Ana', true)).toBe('Este es nuestro récord, Ana. ¿Lo pasamos la semana que viene?');
	});

	it('en Progreso con la racha cortada no culpa a la persona y dice los días que quedan', () => {
		const frase = KIN_PESTANAS.progreso.rachaPerdida;
		expect(frase.saludo('Ana')).toBe('Ana, ¿viste mis escalones? Juraría que los dejé aquí.');
		expect(frase.saludo('')).toBe('¿Viste mis escalones? Juraría que los dejé aquí.');
		expect(frase.suspirar(1)).toBe('Ah, ya me acordé: la semana pasada no llegamos y se cortó la racha.');
		expect(frase.suspirar(5)).toBe('Ah, ya me acordé: hace 5 semanas no llegamos y se cortó la racha.');
		expect(frase.buscar(8, 'Ana')).toBe(
			'Las 8 sesiones que hicimos siguen aquí, Ana. Esas no se borran. Eso sí, un poco de polvo sí que tienen…',
		);
		expect(frase.animarse(2, 3, 'Ana')).toBe('Con 2 días más esta semana pongo el primer escalón.');
		expect(frase.animarse(1, 2, 'Ana')).toBe('Con un día más esta semana pongo el primer escalón.');
		expect(frase.animarse(3, 1, 'Ana')).toBe('Esta semana ya no llegamos, Ana. El lunes empezamos otra.');
	});

	it('en Progreso con racha cuenta el escalón de la semana', () => {
		const frase = KIN_PESTANAS.progreso.conRacha;
		expect(frase.semana(1, 3, 'Ana')).toBe('El escalón de esta semana lleva 1 de 3 días, Ana.');
		expect(frase.semana(0, 3, '')).toBe('El escalón de esta semana está sin empezar.');
	});

	it('sin racha todavía, sin sesiones, retomando y tras dolor explican el escalón', () => {
		const p = KIN_PESTANAS.progreso;
		expect(p.escalonNoLlega('Ana')).toBe(
			'El escalón de esta semana ya no se completa, Ana. El lunes empezamos otro.',
		);
		expect(p.escalonNoLlega('')).toBe(
			'El escalón de esta semana ya no se completa. El lunes empezamos otro.',
		);
		expect(p.sinRachaAun.saludo(true, 'Ana')).toBe(
			'Este escalón es el de esta semana, Ana. Cuando lo terminemos, me subo.',
		);
		expect(p.sinRachaAun.saludo(false, 'Ana')).toBe(p.escalonNoLlega('Ana'));
		expect(p.sinRachaAun.contar(1, 2, 'Ana')).toBe('Esta semana llevamos 1 de 2 días, Ana.');
		expect(p.sinRachaAun.rascar('45 minutos')).toBe(
			'Vaya, hasta ahora sumamos… hmm… ¡45 minutos de entrenamiento!',
		);
		expect(p.sinSesiones.saludo('Ana')).toBe(
			'Este es nuestro primer escalón, Ana. Se construye con los días que entrenemos.',
		);
		expect(p.sinSesiones.contar(3)).toBe(
			'Lleva 3 bloques, uno por cada día de tu plan. Todavía no pusimos ninguno.',
		);
		expect(p.sinSesiones.contar(1)).toBe(
			'Lleva un solo bloque, porque tu plan es de un día por semana. Todavía no lo pusimos.',
		);
		expect(p.sinSesiones.animarse('Ana')).toBe(
			'¿Hacemos la primera sesión, Ana? El botón está justo después de mí.',
		);
		expect(p.retomando.saludo(1, 3, true, 'Ana')).toBe(
			'Empezamos un escalón nuevo, Ana. Ya lleva 1 de 3 días.',
		);
		expect(p.retomando.saludo(1, 3, false, 'Ana')).toBe(p.escalonNoLlega('Ana'));
		expect(p.retomando.contar(4)).toBe(
			'Cuando lo terminemos, me subo. Nuestro récord es de 4 semanas seguidas.',
		);
		expect(p.retomando.contar(1)).toBe(
			'Cuando lo terminemos, me subo. Una vez ya completamos una semana.',
		);
		expect(p.retomando.sesiones(12, 'Ana')).toBe(
			'Las 12 sesiones que hicimos siguen aquí, Ana. Esas no se borran.',
		);
		expect(p.trasDolor.saludo('Ana')).toBe(
			'Los escalones pueden esperar, Ana. Primero, que se te pase el dolor.',
		);
		expect(p.trasDolor.saludar).toBe(
			'Seguimos cuando puedas. Si el dolor no se va, consulta a un profesional.',
		);
	});
});
