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
				expect(parte.parrafos.length, `párrafos de ${id}`).toBeGreaterThan(0);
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
		expect(TEMAS_AYUDA.kin.partes.find((p) => p.subtitulo === 'En las otras pestañas')?.parrafos).toEqual([
			'En Ejercicios, Kin salta la cuerda y dice en qué variante estás de cada movimiento. En Progreso se sube a una pila con una baldosa por cada semana de tu racha. En Perfil repasa tu ficha. Al tocar a Kin, en todas dice algo más.',
		]);
		expect(textoDe('kin')).toContain('Cuando Kin no está a la vista, no se mueve ni suena.');
	});
});
