// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { AJUSTES } from './ajustes';
import { leerAspecto } from '$lib/aspecto/aspecto';
import { leerAnimaciones } from '$lib/aspecto/movimiento';
import { activados, tocaMostrar } from '$lib/consejos-primera-vez/consejos';
import { preferenciaAnunciosGestos } from '$lib/kin/gestos';
import { kinSeMuestra } from '$lib/kin/presencia';
import { pantallaEncendidaActivada } from '$lib/pantalla/despierta';
import { leerModoSesion, leerSegundosDePreparacion, leerVelocidad } from '$lib/sesion/ajustes-sesion';
import { vozKinActivada, volumenVozKin } from '$lib/sonido/ajustes-kin';
import { sonidoEncendido } from '$lib/sonido/catalogo';
import { musicaActivada, pistaFondo, volumenMusica } from '$lib/sonido/musica';
import { sonidosActivados, temaSonidos, volumenEfectos } from '$lib/sonido/reproducir';
import { velocidadVoz, vozActivada, volumenVoz } from '$lib/voz/ajustes-voz';
import {
	leerActivados,
	leerAvisarRacha,
	leerDias,
	leerHora,
	leerUltimaRacha,
} from '$lib/recordatorios/ajustes-recordatorios';

const CLAVES = [
	'modo-sesion',
	'sesion-seg-por-rep',
	'sesion-preparacion-seg',
	'pantalla-encendida',
	'vuelta-cantidad-completa',
	'musica-activada',
	'volumen-musica',
	'pista-fondo',
	'sonidos-activados',
	'volumen-efectos',
	'tema-sonidos',
	'sonidos-elegidos',
	'voz-kin-activada',
	'volumen-voz-kin',
	'kin-anunciar-gestos',
	'voz-activada',
	'voz-velocidad',
	'voz-volumen',
	'aspecto',
	'animaciones',
	'mostrar-kin',
	'consejos-de-kin',
	'consejos-vistos',
	'recordatorios-activados',
	'recordatorios-avisar-racha',
	'recordatorios-dias',
	'recordatorios-hora',
	'recordatorios-ultima-racha',
] as const;

const DE_FABRICA: Record<string, unknown> = {
	'modo-sesion': 'automatico',
	'sesion-seg-por-rep': 'normal',
	'sesion-preparacion-seg': 15,
	'pantalla-encendida': true,
	'vuelta-cantidad-completa': null,
	'musica-activada': true,
	'volumen-musica': 0.15,
	'pista-fondo': 'fondo-guitarra.ogg',
	'sonidos-activados': true,
	'volumen-efectos': 1,
	'tema-sonidos': 'efectos',
	'sonidos-elegidos': false,
	'voz-kin-activada': true,
	'volumen-voz-kin': 1,
	'kin-anunciar-gestos': 'algunos',
	'voz-activada': true,
	'voz-velocidad': 1,
	'voz-volumen': 1,
	'aspecto': 'sistema',
	'animaciones': 'activadas',
	'mostrar-kin': true,
	'consejos-de-kin': true,
	'consejos-vistos': true,
	'recordatorios-activados': false,
	'recordatorios-avisar-racha': true,
	'recordatorios-dias': [1, 3, 5],
	'recordatorios-hora': '18:00',
	'recordatorios-ultima-racha': null,
};

const VALIDO: Record<string, string> = {
	'modo-sesion': 'manual',
	'sesion-seg-por-rep': '4',
	'sesion-preparacion-seg': '20',
	'pantalla-encendida': '0',
	'vuelta-cantidad-completa': '1781000000000',
	'musica-activada': '0',
	'volumen-musica': '0.42',
	'pista-fondo': 'fondo-electronica.ogg',
	'sonidos-activados': '0',
	'volumen-efectos': '0.35',
	'tema-sonidos': 'tonos',
	'sonidos-elegidos': '{"seleccion":true}',
	'voz-kin-activada': '0',
	'volumen-voz-kin': '0.7',
	'kin-anunciar-gestos': 'todos',
	'voz-activada': '0',
	'voz-velocidad': '1.6',
	'voz-volumen': '0.5',
	'aspecto': 'contraste',
	'animaciones': 'desactivadas',
	'mostrar-kin': '0',
	'consejos-de-kin': '0',
	'consejos-vistos': '["inicio"]',
	'recordatorios-activados': '1',
	'recordatorios-avisar-racha': '0',
	'recordatorios-dias': '2,4,6',
	'recordatorios-hora': '07:30',
	'recordatorios-ultima-racha': '100',
};

const LEIDO: Record<string, unknown> = {
	'modo-sesion': 'manual',
	'sesion-seg-por-rep': 'lento',
	'sesion-preparacion-seg': 20,
	'pantalla-encendida': false,
	'vuelta-cantidad-completa': '1781000000000',
	'musica-activada': false,
	'volumen-musica': 0.42,
	'pista-fondo': 'fondo-electronica.ogg',
	'sonidos-activados': false,
	'volumen-efectos': 0.35,
	'tema-sonidos': 'tonos',
	'sonidos-elegidos': true,
	'voz-kin-activada': false,
	'volumen-voz-kin': 0.7,
	'kin-anunciar-gestos': 'todos',
	'voz-activada': false,
	'voz-velocidad': 1.6,
	'voz-volumen': 0.5,
	'aspecto': 'contraste',
	'animaciones': 'desactivadas',
	'mostrar-kin': false,
	'consejos-de-kin': false,
	'consejos-vistos': false,
	'recordatorios-activados': true,
	'recordatorios-avisar-racha': false,
	'recordatorios-dias': [2, 4, 6],
	'recordatorios-hora': '07:30',
	'recordatorios-ultima-racha': 100,
};

const LECTOR: Record<string, () => unknown> = {
	'modo-sesion': leerModoSesion,
	'sesion-seg-por-rep': leerVelocidad,
	'sesion-preparacion-seg': leerSegundosDePreparacion,
	'pantalla-encendida': pantallaEncendidaActivada,
	'vuelta-cantidad-completa': () => AJUSTES.sesion.vueltaCantidadCompleta.leer(),
	'musica-activada': musicaActivada,
	'volumen-musica': volumenMusica,
	'pista-fondo': pistaFondo,
	'sonidos-activados': sonidosActivados,
	'volumen-efectos': volumenEfectos,
	'tema-sonidos': temaSonidos,
	'sonidos-elegidos': () => sonidoEncendido('seleccion'),
	'voz-kin-activada': vozKinActivada,
	'volumen-voz-kin': volumenVozKin,
	'kin-anunciar-gestos': preferenciaAnunciosGestos,
	'voz-activada': vozActivada,
	'voz-velocidad': velocidadVoz,
	'voz-volumen': volumenVoz,
	'aspecto': leerAspecto,
	'animaciones': leerAnimaciones,
	'mostrar-kin': kinSeMuestra,
	'consejos-de-kin': () => activados(),
	'consejos-vistos': () => tocaMostrar('inicio'),
	'recordatorios-activados': leerActivados,
	'recordatorios-avisar-racha': leerAvisarRacha,
	'recordatorios-dias': () => leerDias(3),
	'recordatorios-hora': leerHora,
	'recordatorios-ultima-racha': leerUltimaRacha,
};

const PERMITIDOS = new Set([
	'src/app.html',
	'src/lib/errores/registro.ts',
	'src/lib/onboarding/estado.ts',
	'src/lib/preferencias/guardadas.ts',
]);

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

function listarArchivos(carpeta: string): string[] {
	const archivos: string[] = [];
	for (const entrada of readdirSync(carpeta)) {
		const completa = join(carpeta, entrada);
		if (statSync(completa).isDirectory()) {
			archivos.push(...listarArchivos(completa));
		} else {
			archivos.push(completa);
		}
	}
	return archivos;
}

describe('declaración única de preferencias', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('declara exactamente las claves previstas y sin repetir', () => {
		const claves = Object.values(AJUSTES).flatMap((grupo) =>
			Object.values(grupo).map((entrada) => entrada.clave)
		);
		expect(CLAVES).toHaveLength(28);
		expect(new Set(claves).size).toBe(claves.length);
		expect(claves).toEqual([...CLAVES]);
	});

	it('cada preferencia da su valor de fábrica escrito como literal', () => {
		for (const clave of CLAVES) {
			expect(LECTOR[clave](), clave).toStrictEqual(DE_FABRICA[clave]);
		}
	});

	it('lee igual lo guardado a mano con cada clave', () => {
		for (const clave of CLAVES) {
			localStorage.clear();
			localStorage.setItem(clave, VALIDO[clave]);
			expect(LECTOR[clave](), clave).toStrictEqual(LEIDO[clave]);
		}
	});

	it('un valor ilegible cae en el valor de fábrica de cada clave', () => {
		for (const clave of CLAVES) {
			localStorage.clear();
			localStorage.setItem(clave, 'valor-ilegible');
			expect(LECTOR[clave](), clave).toStrictEqual(DE_FABRICA[clave]);
		}
	});

	it('la preferencia de gestos lee los valores anteriores y los tres actuales sin escribir', () => {
		for (const [guardado, esperado] of [
			['1', 'algunos'],
			['0', 'ninguno'],
			['todos', 'todos'],
			['algunos', 'algunos'],
			['ninguno', 'ninguno'],
			['valor-ilegible', 'algunos'],
		] as const) {
			localStorage.clear();
			localStorage.setItem('kin-anunciar-gestos', guardado);
			expect(AJUSTES.vozKin.anunciarGestos.leer(), guardado).toBe(esperado);
			expect(localStorage.getItem('kin-anunciar-gestos')).toBe(guardado);
		}
		localStorage.clear();
		expect(AJUSTES.vozKin.anunciarGestos.leer()).toBe('algunos');
		expect(localStorage.getItem('kin-anunciar-gestos')).toBeNull();
	});

	it('ningún archivo de producción fuera de las excepciones toca el almacén', () => {
		const infractores = listarArchivos(join(RAIZ, 'src'))
			.map((ruta) => ruta.slice(RAIZ.length + 1))
			.filter((ruta) => !ruta.endsWith('.test.ts') && !PERMITIDOS.has(ruta))
			.filter((ruta) => readFileSync(join(RAIZ, ruta), 'utf-8').includes('localStorage.'));
		expect(infractores).toEqual([]);
	});

	it('las dos claves que lee app.html están declaradas', () => {
		const html = readFileSync(join(RAIZ, 'src', 'app.html'), 'utf-8');
		const clavesHtml = [...html.matchAll(/localStorage\.getItem\('([^']+)'\)/g)].map((m) => m[1]);
		expect(clavesHtml).toEqual(['aspecto', 'animaciones']);
		for (const clave of clavesHtml) expect(CLAVES).toContain(clave);
	});
});
