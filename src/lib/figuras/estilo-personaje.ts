// Todo lo que decide cómo se ve el personaje sobre el esqueleto. Acá solo
// hay datos: cambiar estos números cambia el dibujo, no la geometría.

export const ESTILO_PERSONAJE = {
	// Detalle según el ancho medido en píxeles CSS. La vincha y el lente van
	// siempre; cada nivel dice qué se añade y cuántas cintas se dibujan.
	detalle: {
		umbralMediano: 72,
		umbralGrande: 160,
		chico: { reflejo: false, patilla: false, cintas: 1 },
		mediano: { reflejo: false, patilla: true, cintas: 2 },
		grande: { reflejo: true, patilla: true, cintas: 2 },
	},

	// Grosores del cuerpo.
	grosorCerca: 5.5,
	grosorLejano: 5.5,
	grosorTronco: 8,
	grosorTorsoFrente: 6,
	grosorSeparacion: 8.5,

	// Cabeza.
	radioCabeza: 8,

	// Vincha. El largo se calcula en personaje.ts para que quepa en la
	// cabeza; margenBorde deja aire entre el borde de la vincha y el cráneo.
	vincha: {
		subida: 2.7,
		grosor: 2.2,
		grosorFilete: 3.8,
		margenBorde: 0.2,
	},

	// Cintas.
	cintas: {
		piezas: [
			{ largo: 9, angulo: 30 },
			{ largo: 7, angulo: 50 },
		],
		curvaControl: 1.5,
		grosor: 2.5,
	},

	// Atraso de la tela.
	atraso: {
		punta: 120,
		control: 60,
		maximo: 6,
	},

	// Anteojos de perfil. Las parejas son (adelante, arriba) en el marco de
	// la cabeza; el contorno va hasta la curva y se cierra en el inicio.
	lentePerfil: {
		borde: 2.4,
		contorno: [
			[1.8, 0.4],
			[8.5, 0.4],
			[8.5, -3.9],
			[1.8, -2.2],
			[4.6, -3.7],
		],
		reflejo: [
			[4.5, -0.4],
			[6.1, -2.1],
		],
		grosorReflejo: 0.7,
		opacidadReflejo: 0.85,
		patilla: [
			[1.8, -0.6],
			[-6.3, 0],
		],
		grosorPatilla: 1.2,
		grosorPatillaFilete: 2.6,
	},

	// Anteojos de frente: mismo marco, sin girar.
	lenteFrente: {
		radio: 2.3,
		separacion: 3,
		alto: -1.8,
		borde: 2.4,
		puente: [
			[-0.7, -1.3],
			[0.7, -1.3],
		],
		grosorPuente: 1.2,
		reflejo: [
			[-0.6, 0.4],
			[0.4, -0.6],
		],
		grosorReflejo: 0.7,
		opacidadReflejo: 0.85,
	},

	// Mirada.
	umbralPie: 2,
	umbralCabeza: 2,
	umbralCara: 0.15,

	// Colores.
	colores: {
		cuerpo: 'var(--color-text-primary)',
		lejano: 'var(--color-border-strong)',
		adorno: 'var(--color-logro)',
		fondo: 'var(--figura-fondo, var(--color-surface-alt))',
	},
} as const;
