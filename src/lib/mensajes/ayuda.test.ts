// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { GRUPOS_AYUDA, TEMAS_AYUDA, TOTAL_TEMAS } from './ayuda';
import rules from '$lib/../../static/data/rules.json' with { type: 'json' };
import objetivos from '$lib/../../static/data/objetivos.json' with { type: 'json' };
import { SEGUNDOS_POR_VELOCIDAD } from '$lib/sesion/ajustes-sesion';
import { musicaActivada } from '$lib/sonido/musica';
import { leerAnimaciones } from '$lib/aspecto/movimiento';

function textoDe(id: string): string {
	return TEMAS_AYUDA[id].partes.flatMap((parte) => parte.parrafos).join(' ');
}

function enMinutos(segundos: number): string {
	const minutos = segundos / 60;
	if (minutos === 1) return '1 minuto';
	const enteros = Math.floor(minutos);
	return minutos - enteros === 0.5
		? `${enteros} minuto${enteros > 1 ? 's' : ''} y medio`
		: `${minutos} minutos`;
}

describe('índice de la ayuda', () => {
	it('cada tema del índice existe y no sobra ninguno', () => {
		const listados = GRUPOS_AYUDA.flatMap((grupo) => grupo.temas);
		expect(Object.keys(TEMAS_AYUDA)).toEqual(listados);
		expect(listados.length).toBe(TOTAL_TEMAS);
		expect(new Set(listados).size).toBe(TOTAL_TEMAS);
	});

	it('ningún tema ni parte está vacía', () => {
		for (const [id, tema] of Object.entries(TEMAS_AYUDA)) {
			expect(tema.titulo.trim().length, `título de ${id}`).toBeGreaterThan(0);
			expect(tema.partes.length, `partes de ${id}`).toBeGreaterThan(0);
			for (const parte of tema.partes) {
				expect(
					parte.parrafos.length + (parte.filas?.length ?? 0),
					`contenido de ${id}`
				).toBeGreaterThan(0);
				for (const parrafo of parte.parrafos) {
					expect(parrafo.trim().length, `párrafo de ${id}`).toBeGreaterThan(0);
				}
			}
		}
	});

	it('un tema con más de tres párrafos tiene subtítulos, menos actualizar', () => {
		for (const [id, tema] of Object.entries(TEMAS_AYUDA)) {
			const cantidad = tema.partes.reduce((total, parte) => total + parte.parrafos.length, 0);
			if (id === 'actualizar') {
				expect(cantidad).toBeGreaterThan(3);
				expect(tema.partes.some((parte) => parte.subtitulo)).toBe(false);
			} else if (cantidad > 3) {
				expect(tema.partes.some((parte) => parte.subtitulo), `subtítulos de ${id}`).toBe(true);
			}
		}
	});
});

describe('datos de la ayuda cruzados con el código', () => {
	it('la pausa dura los días que fija el motor', () => {
		const dias = rules.dolor['RULE-DOLOR-BLOQUEO-DIAS'];
		expect(textoDe('dolor')).toContain(`pausa durante ${dias} días`);
		expect(textoDe('dolor')).toContain(`A los ${dias} días`);
		expect(textoDe('dolor')).toContain(`otros ${dias} días`);
	});

	it('cada objetivo dice las repeticiones y el descanso de sus reglas', () => {
		const casos = [
			['fuerza', 'FUERZA', 'Fuerza'],
			['hipertrofia', 'HIPER', 'Hipertrofia'],
			['resistencia', 'RESIS', 'Resistencia'],
		] as const;
		for (const [id, prefijo, subtitulo] of casos) {
			const reglas = objetivos[id as 'fuerza' | 'hipertrofia' | 'resistencia'];
			const minimo = reglas[`OBJ-${prefijo}-REPS-MIN` as keyof typeof reglas];
			const maximo = reglas[`OBJ-${prefijo}-REPS-MAX` as keyof typeof reglas];
			const descanso = reglas[`OBJ-${prefijo}-DESCANSO-SEG` as keyof typeof reglas];
			const texto = TEMAS_AYUDA.objetivos.partes.find((p) => p.subtitulo === subtitulo)?.parrafos.join(' ') ?? '';
			expect(texto, `parte de ${subtitulo}`).toContain(`${minimo} a ${maximo} repeticiones`);
			expect(texto).toContain(enMinutos(Number(descanso)));
		}
	});

	it('las velocidades dicen los segundos de los ajustes de la sesión', () => {
		const texto = textoDe('ritmo');
		expect(texto).toContain(`${SEGUNDOS_POR_VELOCIDAD.rapido} segundos en rápido`);
		expect(texto).toContain(`${SEGUNDOS_POR_VELOCIDAD.normal} en normal`);
		expect(texto).toContain(`${SEGUNDOS_POR_VELOCIDAD.lento} en lento`);
	});

	it('el modo automático explica el cambio de lado', () => {
		expect(textoDe('sesion')).toContain(
			'En los ejercicios que se hacen de un lado y después del otro, la app cuenta los dos y te avisa cuándo cambiar.',
		);
	});

	it('el respaldo de la sesión caduca a las 12 horas', () => {
		const fuente = readFileSync('src/lib/db/sesion-en-curso.ts', 'utf8');
		expect(fuente).toContain('12 * 60 * 60 * 1000');
		expect(textoDe('salir')).toContain('durante 12 horas');
	});

	describe('valores de fábrica', () => {
		beforeEach(() => localStorage.clear());

		it('la música dice que viene activada y así arranca', () => {
			expect(textoDe('avisos')).toContain('activada de forma predeterminada');
			expect(musicaActivada()).toBe(true);
		});

		it('la ayuda dice los caminos nuevos de los sonidos y las voces', () => {
			expect(textoDe('kin')).toContain('Configuración, Sonido y música, Voz de Kin');
			expect(textoDe('avisos')).toContain('Configuración, Sonido y música, Efectos de sonido, «Elegir sonidos»');
			expect(textoDe('avisos')).toContain('Configuración, Sonido y música, Música');
			expect(textoDe('avisos')).toContain('Configuración, Sonido y música, Voz de la sesión');
		});

		it('las animaciones dicen que vienen activadas y así arrancan', () => {
			expect(textoDe('pantalla')).toContain('activadas de forma predeterminada');
			expect(leerAnimaciones()).toBe('activadas');
		});
	});
});

describe('ayuda del tema Kin', () => {
	it('explica que Kin y su globo son un solo botón con respuestas distintas', () => {
		const parte = TEMAS_AYUDA.kin.partes.find((p) => p.subtitulo === 'En Inicio');
		expect(parte?.parrafos).toEqual([
			'Kin y su globo son un solo botón. Cada vez que tocas a Kin dice algo distinto: primero muestra el ejercicio con el que empieza tu próxima sesión y después responde sobre su aspecto y sobre lo que entrenaron. Si ya entrenaste hoy, descansa.',
		]);
	});

	it('explica qué hace Kin en las otras pestañas y que calla fuera de la vista', () => {
		expect(TEMAS_AYUDA.kin.partes[0].parrafos).toEqual([
			'Kin es el personaje de la app y hace los ejercicios en los dibujos. No ve, lee en braille y usa un bastón blanco, que deja a un lado para entrenar. Lleva vincha deportiva y lentes oscuros.',
		]);
		expect(TEMAS_AYUDA.kin.partes.find((p) => p.subtitulo === 'En las otras pestañas')?.parrafos).toEqual([
			'En Ejercicios, Kin salta la cuerda y dice en qué variante estás de cada movimiento. En Progreso construye un escalón por semana, con un bloque por cada día de tu plan. Cuando lo termina, se sube. En Perfil lee tu ficha en braille. Al tocar a Kin, en todas dice algo más.',
		]);
		expect(textoDe('kin')).toContain('Cuando Kin no está a la vista, no se mueve ni suena.');
	});
});

describe('guía de sonidos en la Ayuda', () => {
	it('está en Entrenamiento después de El ritmo de las repeticiones', () => {
		const entrenamiento = GRUPOS_AYUDA.find((g) => g.id === 'entrenar');
		expect(entrenamiento?.temas).toContain('sonidos');
		expect(entrenamiento?.temas.indexOf('sonidos')).toBe(
			(entrenamiento?.temas.indexOf('ritmo') ?? -1) + 1
		);
		expect(TEMAS_AYUDA.sonidos.titulo).toBe('Qué significa cada sonido');
		expect(TEMAS_AYUDA.sonidos.partes[0].parrafos).toEqual([
			'Toca un sonido para escucharlo. Suena aunque esté desactivado.'
		]);
	});

	it('cada grupo de la guía tiene encabezado de nivel 2 y sus filas', () => {
		const partes = TEMAS_AYUDA.sonidos.partes.slice(1);
		expect(partes.map((p) => p.subtitulo)).toEqual([
			'Antes de empezar',
			'Durante la serie',
			'En el descanso',
			'Al terminar',
			'Dolor y avisos',
			'En la app',
			'Voz de Kin',
			'Vibraciones'
		]);
		for (const parte of partes) {
			expect(parte.parrafos).toEqual([]);
			expect(parte.filas?.length).toBeGreaterThan(0);
		}
	});

	it('el tema de ritmo lleva el botón de dos repeticiones en Velocidad', () => {
		const velocidad = TEMAS_AYUDA.ritmo.partes.find((p) => p.subtitulo === 'Velocidad');
		expect(velocidad?.escucharDosRepeticiones).toBe(true);
	});

	it('Sonidos, música y vibraciones manda a la guía y nombra el sonido de volver', () => {
		expect(TEMAS_AYUDA.avisos.partes.find((p) => p.subtitulo === 'Sonidos')?.parrafos).toEqual([
			'Indican cada paso de la sesión y las acciones en la app. En «Qué significa cada sonido», en esta Ayuda, puedes escucharlos uno por uno.',
			'En Configuración, Sonido y música, Efectos de sonido, «Elegir sonidos» activa o desactiva cada uno.'
		]);
		expect(TEMAS_AYUDA.avisos.partes.find((p) => p.subtitulo === 'Vibraciones')?.parrafos).toEqual([
			'Una vibración larga indica un cambio. Tres vibraciones cortas indican que faltan 3 segundos de descanso. También están en «Qué significa cada sonido».'
		]);
		const creditos = TEMAS_AYUDA.avisos.partes.find((p) => p.subtitulo === 'Créditos')?.parrafos;
		expect(creditos).toEqual([
			'Efectos de sonido de ElevenLabs (elevenlabs.io) y de Mixkit (mixkit.co).',
			'El sonido de volver es whoosh.soft, de junggle (freesound.org/s/73263), con licencia CC BY 4.0 (creativecommons.org/licenses/by/4.0). Se recortó y se bajó su volumen.'
		]);
	});
});

describe('ayuda de la vuelta y del calentamiento', () => {
	it('explica la vuelta después de una pausa en Tu plan', () => {
		const partes = TEMAS_AYUDA.plan.partes;
		const duracion = partes.findIndex((p) => p.subtitulo === 'Duración');
		const parte = partes[duracion + 1];
		expect(parte.subtitulo).toBe('Después de una pausa');
		expect(parte.parrafos).toEqual([
			'Si pasas dos semanas o más sin entrenar, la app reduce la cantidad de cada ejercicio: a la mitad la primera semana, y al 70 % la segunda. En Inicio puedes elegir la cantidad completa.',
		]);
	});

	it('dice que mientras la cantidad está reducida no hay revisión', () => {
		const partes = TEMAS_AYUDA.revision.partes;
		expect(partes.at(-1)?.subtitulo).toBe('Después de una pausa');
		expect(partes.at(-1)?.parrafos).toEqual(['Mientras la cantidad está reducida no hay revisión.']);
	});

	it('dice que las sesiones no incluyen calentamiento', () => {
		const partes = TEMAS_AYUDA.tecnica.partes;
		const tecnica = partes.findIndex((p) => p.subtitulo === 'La técnica');
		const parte = partes[tecnica + 1];
		expect(parte.subtitulo).toBe('El calentamiento');
		expect(parte.parrafos).toEqual([
			'Las sesiones no incluyen calentamiento. Si quieres hacerlo, hazlo antes de tocar «Iniciar entrenamiento».',
		]);
	});
});

describe('ayuda de la música', () => {
	it('explica que en la sesión se atenúa y que se desactiva en Configuración', () => {
		const parte = TEMAS_AYUDA.avisos.partes.find((p) => p.subtitulo === 'Música');
		expect(parte?.parrafos).toEqual([
			'Está activada de forma predeterminada. Durante la sesión se puede atenuar. Se desactiva, y se cambia su volumen, en Configuración, Sonido y música, Música.',
		]);
	});
});
