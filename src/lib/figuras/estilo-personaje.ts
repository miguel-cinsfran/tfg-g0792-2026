// Todo lo que decide cómo se ve el personaje sobre el esqueleto. Aquí solo
// hay datos: cambiar estos números cambia el dibujo, no la geometría.

export const ESTILO_PERSONAJE = {
	// Detalle según el ancho medido en píxeles CSS. La vincha y el lente van
	// siempre; cada nivel dice qué se añade y cuántas cintas se dibujan.
	detalle: {
		umbralMediano: 72,
		umbralGrande: 160,
		chico: { reflejo: false, patilla: false, cintas: 1, boca: false },
		mediano: { reflejo: false, patilla: true, cintas: 2, boca: true },
		grande: { reflejo: true, patilla: true, cintas: 2, boca: true },
	},

	// Radios de los miembros, en el orden hombro, codo, muñeca y mano.
	miembro: {
		filetePierna: [4.7, 4, 4, 3.1],
		pierna: [3.6, 2.9, 2.9, 2.1],
		shortPierna: [3.9, 3.5],
		zapatilla: [2.3, 1.9],
		fileteBrazo: [3.9, 3.4, 3.4, 2.8],
		brazo: [2.9, 2.4, 2.4, 1.8],
		mano: 2.3,
		manga: [3.4, 3.1],
		tronco: [4.6, 5.4],
		shortTronco: [4.5, 4.6],
		cuello: [2.6, 2.4],
		hombrosFrente: 3.4,
		torsoFrente: 5.6,
		cinturon: 3.6,
	},

	radioCabeza: 9.6,

	cabeza: {
		cuello: 4.2,
		pisoMargen: 1.1,
		alturaVincha: 0.42,
	},

	// La vincha es una banda del contorno al contorno, recortada por la
	// cabeza. La altura y el ancho son fracciones del radio.
	vincha: {
		banda: 0.16,
		margen: 0.04,
		filete: 0.7,
	},

	// Las cintas salen de la nuca con el largo y la caída del boceto, dados
	// como fracciones del radio.
	cintas: {
		piezas: [
			{ caida: 0.35, largo: 0.85 },
			{ caida: 0.8, largo: 0.68 },
		],
		animo: {
			contento: [
				{ atras: 1, abajo: -0.45, largo: 1, curva: 1.5 },
				{ atras: 1, abajo: 0.1, largo: 0.85, curva: 1.5 },
			],
			triste: [
				{ atras: 0.86, abajo: 1.13, largo: 1.42, curva: 6 },
				{ atras: 0.66, abajo: 0.78, largo: 1.02, curva: 4 },
			],
		},
		curvaControl: 1.5,
		grosor: 2.5,
	},

	// Atraso de la tela entre cuadros.
	atraso: {
		punta: 120,
		control: 60,
		maximo: 6,
	},

	// Anteojos de perfil: rectángulo redondeado en el marco de la cabeza.
	// Las parejas son (adelante, arriba) en fracciones del radio.
	lentePerfil: {
		centro: [0.64, -0.05],
		ancho: 0.58,
		alto: 0.42,
		borde: 0.9,
		reflejo: [
			[-1.1, -0.7],
			[0.7, -0.7],
		],
		grosorReflejo: 0.7,
		opacidadReflejo: 0.85,
		patilla: [
			[0.35, -0.03],
			[-0.2, 0],
		],
		grosorPatilla: 0.9,
	},

	// Anteojos de frente: dos rectángulos sin girar, con puente.
	lenteFrente: {
		centros: [-0.31, 0.31],
		altura: -0.05,
		ancho: 0.46,
		alto: 0.42,
		borde: 0.9,
		puente: [
			[-0.14, 0.02],
			[0.14, 0.02],
		],
		grosorPuente: 1.1,
		reflejo: [
			[-1.1, -0.7],
			[0.7, -0.7],
		],
		grosorReflejo: 0.7,
		opacidadReflejo: 0.85,
	},

	// La boca: inicio, control y fin en el marco de la cabeza, como
	// fracciones del radio. Triste es una línea corta: curvada parece un bigote.
	boca: {
		contento: {
			frente: [[-0.34, -0.48], [0, -0.86], [0.34, -0.48]],
			perfil: [[0.30, -0.50], [0.56, -0.78], [0.80, -0.42]],
		},
		tranquila: {
			frente: [[-0.2, -0.56], [0, -0.7], [0.2, -0.56]],
			perfil: [[0.36, -0.56], [0.56, -0.74], [0.74, -0.54]],
		},
		triste: {
			frente: [[-0.18, -0.6], [0, -0.6], [0.18, -0.6]],
			perfil: [[0.42, -0.60], [0.57, -0.61], [0.72, -0.59]],
		},
		grosor: 0.9,
	},

	// Índice de Kin: medidas de la mano del boceto, en unidades del esqueleto.
	indice: {
		direccion: [1, -0.35] as readonly [number, number],
		largo: 5.6,
		uno: {
			palma: [-0.4, 1.5, 2.2, 2.0] as readonly number[],
			dedo: [1, 0.3, 5.6, 0, 1.15, 0.95] as readonly number[],
		},
		puno: {
			base: [-0.9, 0.9, 3.3, 3.1, 2.6, 2.4] as readonly number[],
			dedo: [1, 6, 1.8, 1.6, 1.1, 0.9] as readonly number[],
		},
	},

	// La vuelta sobre su eje. Lo que cada parte se aparta del centro cuando
	// Kin queda de espaldas, y hasta dónde del giro se ve la cara (en senos).
	giro: {
		hombros: 5,
		cadera: 3.4,
		brazo: [7.4, 9, 9.2] as readonly number[],
		pierna: 3.8,
		torso: 3.2,
		paso: 2.4,
		abreCinta: 3,
		caraHasta: 0.86,
		corrimientoCara: 0.95,
		nudoDesde: 0.2,
		radioNudo: 1.9,
	},

	// Mirada.
	umbralPie: 2,
	umbralCabeza: 2,
	umbralCara: 0.15,

	// Colores. La ropa lejana se apaga con el fondo de la figura.
	colores: {
		cuerpo: 'var(--color-text-primary)',
		lejano: 'var(--color-border-strong)',
		ropa: 'var(--color-kin-ropa)',
		short: 'var(--color-kin-short)',
		ropaLejana: 'color-mix(in srgb, var(--color-kin-ropa) 55%, var(--personaje-color-fondo))',
		shortLejano: 'color-mix(in srgb, var(--color-kin-short) 55%, var(--personaje-color-fondo))',
		lente: 'var(--color-lente)',
		fondo: 'var(--figura-fondo, var(--color-surface-alt))',
	},
} as const;
