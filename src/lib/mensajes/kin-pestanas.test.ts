import { describe, it, expect } from 'vitest';
import { KIN_PESTANAS } from './kin-pestanas';

describe('las frases de Kin en las pestañas', () => {
	it('en Perfil repasa la ficha', () => {
		expect(KIN_PESTANAS.perfil).toEqual({
			saludo: '¡A ver, a ver! Estoy repasando tus datos, que no se me escape nada.',
			recorrer: 'Con esta ficha armo tus sesiones, así que la leo enterita.',
			acercar: '¿Cambió algo? Toca Configuración y lo corregimos, que yo tomo nota.',
			pensar: '¡Bueno! Ya casi me la sé de memoria.',
		});
	});

	it('en Ejercicios calienta con la cuerda y dice la variante de cada movimiento', () => {
		expect(KIN_PESTANAS.ejercicios.saludo).toBe(
			'Yo voy calentando con la cuerda. ¡Elige un ejercicio y te muestro cómo se hace!',
		);
		expect(KIN_PESTANAS.ejercicios.variantes('empujar hacia delante', ['Flexión en pared'])).toBe(
			'Empujar hacia delante: vamos por Flexión en pared.',
		);
		expect(KIN_PESTANAS.ejercicios.variantes('abdomen', ['Plancha de rodillas', 'Extensión cruzada'])).toBe(
			'Abdomen: vamos por Plancha de rodillas y Extensión cruzada.',
		);
	});

	it('en Progreso con racha dice la semana, el lejos, el tantear y el festejo', () => {
		const frase = KIN_PESTANAS.progreso.conRacha;
		expect(frase.saludo(1)).toBe(
			'¡Ya tenemos la primera baldosa! Pongo una por cada semana que completamos.',
		);
		expect(frase.saludo(3)).toBe(
			'¡Mira hasta dónde subimos! Son 3 semanas seguidas, con una baldosa por cada una.',
		);
		expect(frase.saludo(9)).toBe(
			'¡Son 9 semanas seguidas! Ya no me entran más baldosas en la pila.',
		);
		expect(frase.lejos).toBe('¡Desde esta altura se ve todo lo que entrenamos!');
		expect(frase.tantear).toBe(
			'Si una semana no llegamos, la pila empieza de nuevo. ¡Por ahora aguanta bien!',
		);
		expect(frase.festejar(5)).toBe(
			'Nuestra pila más alta fue de 5 semanas. ¡A ver si la pasamos!',
		);
		expect(frase.festejar(0)).toBe('¡Y esta es la pila más alta que hicimos!');
	});

	it('en Progreso con la racha cortada no culpa a la persona y termina animándose', () => {
		expect(KIN_PESTANAS.progreso.rachaPerdida).toEqual({
			saludo: '¡Uy! ¿Y mis baldosas? Yo las había dejado por aquí…',
			suspirar: 'Se nos cortó la racha, así que la pila empieza de nuevo. ¡A cualquiera le pasa!',
			buscar: 'Las sesiones que ya hicimos siguen todas guardadas en el historial.',
			animarse: '¡Bueno, ya está! Completamos esta semana y ponemos la primera.',
		});
	});

	it('sin racha todavía y sin sesiones buscan baldosas sin lamentarse', () => {
		expect(KIN_PESTANAS.progreso.sinRachaAun).toEqual({
			saludo: 'Aquí no hay ninguna baldosa todavía. ¡Completamos la semana y pongo la primera!',
			girar: 'Pongo una baldosa por cada semana que completamos, y me subo a la pila.',
			animarse: '¡Ya empezamos! Ahora seguimos con la próxima.',
		});
		expect(KIN_PESTANAS.progreso.sinSesiones).toEqual({
			buscar: 'Por cada semana que completemos pongo una baldosa y me subo. ¡Todavía no tengo ninguna!',
			animarse: '¡Vamos por la primera! El botón viene justo después.',
		});
	});

	it('después de interrumpir por dolor habla sin apuro', () => {
		expect(KIN_PESTANAS.progreso.trasDolor).toEqual({
			saludo: 'Las baldosas esperan, sin apuro. Primero, que te sientas bien.',
			saludar: 'Cuando vuelvas, seguimos desde aquí.',
		});
	});
});
