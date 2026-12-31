<script lang="ts">
	import type { Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto, tramoDe, mezcla } from '$lib/figuras/esqueleto';
	import { capsula } from '$lib/figuras/capsula';
	import { direccionBaston } from '$lib/figuras/objetos-kin';
	import { personaje, type NivelDetalle } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import { esqueletoGirado, lejania, vueltaDe } from '$lib/figuras/giro';
	import CabezaPersonaje from './CabezaPersonaje.svelte';

	type Esqueleto = ReturnType<typeof esqueleto>;
	type Pieza = { d: string; clase: string; relleno?: string };

	let {
		z: perfil,
		figura,
		movimiento,
		nivel,
		transform,
		k = 1,
		giro = null,
	}: {
		z: Esqueleto;
		figura: Figura;
		movimiento: boolean;
		nivel: NivelDetalle;
		transform: string | undefined;
		k?: number;
		giro?: number | null;
	} = $props();

	const M = ESTILO_PERSONAJE.miembro;
	const I = ESTILO_PERSONAJE.indice;

	let vuelta = $derived(giro === null ? null : vueltaDe(giro));
	let z = $derived(vuelta ? esqueletoGirado(perfil, vuelta) : perfil);
	let p = $derived(personaje(perfil, figura));
	let encima = $derived(
		(perfil.brazos[0]![2]![0] - perfil.hombro[0]) * p.arriba[0]
			+ (perfil.brazos[0]![2]![1] - perfil.hombro[1]) * p.arriba[1] > 4,
	);

	function pieza(a: Punto, b: Punto, r1: number, r2: number, clase: string): Pieza {
		return { d: capsula(a, b, r1, r2), clase: `pieza ${clase}` };
	}

	function circulo(centro: Punto, radio: number, clase: string): Pieza {
		const [x, y] = centro;
		return {
			d: `M${+(x - radio).toFixed(1)} ${+y.toFixed(1)}`
				+ `A${radio} ${radio} 0 0 1 ${+(x + radio).toFixed(1)} ${+y.toFixed(1)}`
				+ `A${radio} ${radio} 0 0 1 ${+(x - radio).toFixed(1)} ${+y.toFixed(1)}Z`,
			clase: `pieza ${clase}`,
		};
	}

	// El borde del color del fondo se afina hasta desaparecer cuando el miembro
	// cambia de lado: si no, aparece de golpe en el otro.
	function borde(radio: number, dentro: number, filo: number): number {
		return dentro + (radio - dentro) * filo;
	}

	function pierna(puntos: Punto[], cerca: boolean, filo = 1): Pieza[] {
		const [cadera, rodilla, tobillo, punta] = puntos;
		const pleno = cerca || figura.frente || vuelta !== null;
		const cuerpo = pleno ? 'piel' : 'lejano';
		const short = pleno ? 'short' : 'short-lejos';
		const salida: Pieza[] = [];
		if (cerca && !figura.frente) {
			salida.push(pieza(cadera, rodilla, borde(M.filetePierna[0], M.pierna[0], filo), borde(M.filetePierna[1], M.pierna[1], filo), 'filete'));
			salida.push(pieza(rodilla, tobillo, borde(M.filetePierna[2], M.pierna[2], filo), borde(M.filetePierna[3], M.pierna[3], filo), 'filete'));
		}
		salida.push(pieza(cadera, rodilla, M.pierna[0], M.pierna[1], cuerpo));
		salida.push(pieza(rodilla, tobillo, M.pierna[2], M.pierna[3], cuerpo));
		salida.push(pieza(cadera, mezcla(cadera, rodilla, 0.45), M.shortPierna[0], M.shortPierna[1], short));
		salida.push(pieza(tobillo, punta, M.zapatilla[0], M.zapatilla[1], short));
		return salida;
	}

	function marcoDeDedos(p: Punto, direccion: readonly [number, number]): (x: number, y: number) => Punto {
		const largo = Math.hypot(direccion[0], direccion[1]) || 1;
		const u: Punto = [direccion[0] / largo, direccion[1] / largo];
		let n: Punto = [-u[1], u[0]];
		if (n[1] > 0) n = [-n[0], -n[1]];
		return (x, y) => [p[0] + u[0] * x + n[0] * y, p[1] + u[1] * x + n[1] * y];
	}

	function manoIndice(
		p: Punto, direccion: readonly [number, number], clase: string,
		tipo: 'uno' | 'puno', factor = 1,
	): Pieza[] {
		const P = marcoDeDedos(p, direccion);
		if (tipo === 'uno') {
			const palma = I.uno.palma;
			const dedo = I.uno.dedo;
			return [
				pieza(P(palma[0], 0), P(palma[1], 0), palma[2], palma[3], clase),
				pieza(
					P(dedo[0], dedo[1] * factor),
					P(dedo[0] + (dedo[2] - dedo[0]) * factor, dedo[3] * factor),
					dedo[4], dedo[5], clase,
				),
			];
		}
		const base = I.puno.base;
		const dedo = I.puno.dedo;
		return [
			pieza(P(base[0], 0), P(base[1], 0), base[2], base[3], 'filete'),
			pieza(P(dedo[0], 0), P(dedo[1], 0), dedo[2], dedo[3], 'filete'),
			pieza(P(base[0], 0), P(base[1], 0), base[4], base[5], clase),
			pieza(P(dedo[0], 0), P(dedo[1], 0), dedo[4], dedo[5], clase),
		];
	}

	function brazo(puntos: Punto[], cerca: boolean, filete: boolean, filo = 1): Pieza[] {
		const [hombro, codo, mano] = puntos;
		const pleno = cerca || figura.lateral || figura.frente;
		const cuerpo = pleno ? 'piel' : 'lejano';
		const manga = pleno ? 'ropa' : 'ropa-lejos';
		const salida: Pieza[] = [];
		if (cerca && filete) {
			salida.push(pieza(hombro, codo, borde(M.fileteBrazo[0], M.brazo[0], filo), borde(M.fileteBrazo[1], M.brazo[1], filo), 'filete'));
			salida.push(pieza(codo, mano, borde(M.fileteBrazo[2], M.brazo[2], filo), borde(M.fileteBrazo[3], M.brazo[3], filo), 'filete'));
		}
		salida.push(pieza(hombro, codo, M.brazo[0], M.brazo[1], cuerpo));
		salida.push(pieza(codo, mano, M.brazo[2], M.brazo[3], cuerpo));
		if (cerca && (figura.indice === 'lee' || figura.indice === 'recoge')) {
			const factor = figura.indice === 'recoge' ? 1 - tramoDe(figura, k).paso : 1;
			salida.push(...manoIndice(mano, I.direccion, cuerpo, 'uno', factor));
		} else if (!cerca && figura.indice === 'agarra') {
			salida.push(...manoIndice(mano, direccionBaston(z.baston), cuerpo, 'puno'));
		} else {
			salida.push(circulo(mano, M.mano, cuerpo));
		}
		salida.push(pieza(hombro, mezcla(hombro, codo, 0.38), M.manga[0], M.manga[1], manga));
		return salida;
	}

	// Al girar, el miembro que se va hacia atrás se apaga de a poco y el que
	// viene hacia adelante recupera su color, sin cambiar de golpe.
	const LEJOS = { piel: ESTILO_PERSONAJE.colores.lejano, ropa: ESTILO_PERSONAJE.colores.ropaLejana, short: ESTILO_PERSONAJE.colores.shortLejano };
	const CERCA = { piel: ESTILO_PERSONAJE.colores.cuerpo, ropa: ESTILO_PERSONAJE.colores.ropa, short: ESTILO_PERSONAJE.colores.short };
	function apagar(piezas: Pieza[], cuanto: number): Pieza[] {
		return piezas.map((q) => {
			const papel = q.clase.replace('pieza ', '') as keyof typeof LEJOS;
			if (cuanto === 0 || !(papel in LEJOS)) return q;
			return { ...q, relleno: `color-mix(in srgb, ${LEJOS[papel]} ${(cuanto * 100).toFixed(0)}%, ${CERCA[papel]})` };
		});
	}
	let miembros = $derived.by(() => {
		if (!vuelta) return null;
		const orden = vuelta.cos >= 0 ? [1, 0] : [0, 1];
		const filo = Math.abs(vuelta.cos);
		return orden.map((i, j) => ({
			pierna: apagar(pierna(z.piernas[i]!, j === 1, filo), lejania(vuelta, i)),
			brazo: apagar(brazo(z.brazos[i]!, true, j === 1, filo), lejania(vuelta, i)),
		}));
	});
	let torsoGirado = $derived.by<Pieza[]>(() => {
		if (!vuelta) return [];
		const G = ESTILO_PERSONAJE.giro;
		const s = vuelta.sen;
		const r = (perfilado: number, deEspaldas: number) => perfilado + (deEspaldas - perfilado) * s;
		const en = (q: Punto, costado: number): Punto => [q[0] + costado * s, q[1]];
		const talle = mezcla(z.cadera, z.hombro, 0.14);
		return [
			...[1, -1].map((lado) => pieza(en(z.cadera, lado * G.cadera), en(z.hombro, lado * G.hombros),
				r(M.tronco[0], G.torso), r(M.tronco[1], G.torso), 'ropa')),
			pieza(en(z.hombro, G.hombros * 0.5), en(z.hombro, -G.hombros * 0.5), r(M.tronco[1], G.torso), r(M.tronco[1], G.torso), 'ropa'),
			pieza(z.cadera, z.hombro, r(M.tronco[0], G.torso + 1.6), r(M.tronco[1], G.torso + 1.6), 'ropa'),
			...[1, -1].map((lado) => pieza(en(z.cadera, lado * G.cadera), en(talle, lado * G.cadera),
				r(M.shortTronco[0], M.cinturon), r(M.shortTronco[1], M.cinturon), 'short')),
			pieza(en(z.cadera, G.cadera), en(z.cadera, -G.cadera), r(M.shortTronco[0], M.cinturon), r(M.shortTronco[0], M.cinturon), 'short'),
		];
	});

	let piernaLejana = $derived(pierna(z.piernas[1]!, false));
	let piernaCercana = $derived(pierna(z.piernas[0]!, true));
	let brazoLejano = $derived(brazo(z.brazos[1]!, Boolean(figura.frente), Boolean(figura.frente)));
	let brazoCercano = $derived(brazo(z.brazos[0]!, true, true));
	let torso = $derived(figura.frente
		? []
		: [pieza(z.cadera, z.hombro, M.tronco[0], M.tronco[1], 'ropa tro'),
			pieza(z.cadera, mezcla(z.cadera, z.hombro, 0.14), M.shortTronco[0], M.shortTronco[1], 'short')]);
	let hombros = $derived.by<[Punto, Punto]>(() => {
		const cadera = z.cadera;
		return [[cadera[0] - M.hombrosFrente, cadera[1] - 1], [cadera[0] + M.hombrosFrente, cadera[1] - 1]] as [Punto, Punto];
	});
	let cinturon = $derived(pieza(hombros[0], hombros[1], M.cinturon, M.cinturon, 'short'));
	let poligono = $derived([z.hombros[0]!, z.hombros[1]!, hombros[0], hombros[1]]
		.map((q) => `${+q[0].toFixed(1)},${+q[1].toFixed(1)}`).join(' '));
</script>

{#snippet dibujo(piezas: Pieza[])}
	{#each piezas as q, i (i)}
		<path class={q.clase} d={q.d} style:fill={q.relleno} />
	{/each}
{/snippet}

<g transform={transform}>
	{#if vuelta && miembros}
		{@render dibujo(miembros[0]!.pierna)}
		{@render dibujo(miembros[0]!.brazo)}
		{@render dibujo(torsoGirado)}
		{@render dibujo(miembros[1]!.pierna)}
		{@render dibujo(miembros[1]!.brazo)}
		<CabezaPersonaje z={perfil} f={figura} {movimiento} {nivel} {vuelta} />
	{:else if figura.frente}
		{#each piernaLejana as pie, i (i)}
			<path class={pie.clase} d={pie.d} />
		{/each}
		{#each piernaCercana as pie, i (i)}
			<path class={pie.clase} d={pie.d} />
		{/each}
		<polygon class="ropa-pieza tor" points={poligono} style:stroke-width={M.torsoFrente} />
		<path class={cinturon.clase} d={cinturon.d} />
		<CabezaPersonaje {z} f={figura} {movimiento} {nivel} />
		{#each brazoLejano as pie, i (i)}
			<path class={`${pie.clase} brazo-lejos`} d={pie.d} />
		{/each}
		{#each brazoCercano as pie, i (i)}
			<path class={`${pie.clase} brazo-cerca`} d={pie.d} />
		{/each}
	{:else}
		{#each piernaLejana as pie, i (i)}
			<path class={`${pie.clase} pierna-lejos`} d={pie.d} />
		{/each}
		{#each brazoLejano as pie, i (i)}
			<path class={`${pie.clase} brazo-lejos`} d={pie.d} />
		{/each}
		{#each torso as pie, i (i)}
			<path class={pie.clase} d={pie.d} />
		{/each}
		{#each piernaCercana as pie, i (i)}
			<path class={pie.clase} d={pie.d} />
		{/each}
		{#if !encima}
			{#each brazoCercano as pie, i (i)}
				<path class={`${pie.clase} brazo-cerca`} d={pie.d} />
			{/each}
		{/if}
		<CabezaPersonaje {z} f={figura} {movimiento} {nivel} />
		{#if encima}
			{#each brazoCercano as pie, i (i)}
				<path class={`${pie.clase} brazo-cerca`} d={pie.d} />
			{/each}
		{/if}
	{/if}
</g>

<style>
	path,
	polygon {
		stroke-linejoin: round;
	}
	.pieza {
		stroke: none;
	}
	.filete {
		fill: var(--personaje-color-fondo);
	}
	.piel {
		fill: var(--color-text-primary);
	}
	.lejano {
		fill: var(--color-border-strong);
	}
	.ropa,
	.ropa-pieza {
		fill: var(--color-kin-ropa);
	}
	.ropa-lejos {
		fill: color-mix(in srgb, var(--color-kin-ropa) 55%, var(--personaje-color-fondo));
	}
	.short {
		fill: var(--color-kin-short);
	}
	.short-lejos {
		fill: color-mix(in srgb, var(--color-kin-short) 55%, var(--personaje-color-fondo));
	}
	.tro {
		stroke: none;
	}
	.tor {
		fill: var(--color-kin-ropa);
		stroke: var(--color-kin-ropa);
	}
</style>
