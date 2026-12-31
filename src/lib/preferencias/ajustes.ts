import {
	borrarTexto,
	guardarInterruptor,
	guardarNivel,
	guardarTexto,
	leerInterruptor,
	leerNivel,
	leerTexto
} from './guardadas';

export const PISTAS_FONDO = ['fondo-guitarra.ogg', 'fondo-electronica.ogg'] as const;

export type OpcionDe<T extends { leer: () => string }> = ReturnType<T['leer']>;

function interruptor(clave: string, deFabrica: boolean) {
	return {
		clave,
		leer: (otroDeFabrica = deFabrica): boolean => leerInterruptor(clave, otroDeFabrica),
		guardar: (valor: boolean): void => guardarInterruptor(clave, valor),
	};
}

function nivel(clave: string, deFabrica: number) {
	return {
		clave,
		leer: (): number => leerNivel(clave, deFabrica),
		guardar: (valor: number): number => guardarNivel(clave, valor),
	};
}

function opcion<const V extends readonly [string, ...string[]]>(
	clave: string,
	valores: V,
	deFabrica: V[number]
) {
	return {
		clave,
		leer: (): V[number] => {
			const crudo = leerTexto(clave);
			return crudo !== null && (valores as readonly string[]).includes(crudo)
				? (crudo as V[number])
				: deFabrica;
		},
		guardar: (valor: string): void => {
			if ((valores as readonly string[]).includes(valor)) guardarTexto(clave, valor);
		},
	};
}

function texto(clave: string) {
	return {
		clave,
		leer: (): string | null => leerTexto(clave),
		guardar: (valor: string): void => guardarTexto(clave, valor),
		borrar: (): void => borrarTexto(clave),
	};
}

export const AJUSTES = {
	sesion: {
		modo: opcion('modo-sesion', ['manual', 'automatico'], 'automatico'),
		segundosPorRepeticion: texto('sesion-seg-por-rep'),
		preparacion: texto('sesion-preparacion-seg'),
		pantallaEncendida: interruptor('pantalla-encendida', true),
		vueltaCantidadCompleta: (() => {
			const entrada = texto('vuelta-cantidad-completa');
			return {
				...entrada,
				leer: (): string | null => {
					const valor = entrada.leer();
					return valor !== null && /^\d+$/.test(valor) ? valor : null;
				},
			};
		})(),
	},
	musica: {
		activada: interruptor('musica-activada', true),
		volumen: nivel('volumen-musica', 0.15),
		pista: opcion('pista-fondo', PISTAS_FONDO, 'fondo-guitarra.ogg'),
	},
	efectos: {
		activados: interruptor('sonidos-activados', true),
		volumen: nivel('volumen-efectos', 1),
		tema: opcion('tema-sonidos', ['efectos', 'tonos'], 'efectos'),
		elegidos: texto('sonidos-elegidos'),
	},
	vozKin: {
		activada: interruptor('voz-kin-activada', true),
		volumen: nivel('volumen-voz-kin', 1),
		anunciarGestos: (() => {
			const entrada = opcion('kin-anunciar-gestos', ['todos', 'algunos', 'ninguno'], 'algunos');
			return {
				...entrada,
				leer: (): 'todos' | 'algunos' | 'ninguno' => {
					const crudo = leerTexto(entrada.clave);
					if (crudo === '0') return 'ninguno';
					if (crudo === '1') return 'algunos';
					return entrada.leer();
				},
			};
		})(),
	},
	vozSesion: {
		activada: interruptor('voz-activada', true),
		velocidad: texto('voz-velocidad'),
		volumen: nivel('voz-volumen', 1),
	},
	pantalla: {
		aspecto: opcion('aspecto', ['sistema', 'claro', 'oscuro', 'contraste'], 'sistema'),
		animaciones: opcion('animaciones', ['sistema', 'activadas', 'desactivadas'], 'activadas'),
		mostrarKin: interruptor('mostrar-kin', true),
	},
	consejos: {
		activados: interruptor('consejos-de-kin', true),
		vistos: texto('consejos-vistos'),
	},
	recordatorios: {
		activados: interruptor('recordatorios-activados', false),
		avisarRacha: interruptor('recordatorios-avisar-racha', true),
		dias: texto('recordatorios-dias'),
		hora: texto('recordatorios-hora'),
		ultimaRacha: texto('recordatorios-ultima-racha'),
	},
} as const;
