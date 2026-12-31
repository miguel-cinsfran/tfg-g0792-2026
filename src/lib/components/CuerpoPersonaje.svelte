<script lang="ts">
	import type { Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto, tramoDe, mezcla } from '$lib/figuras/esqueleto';
	import { capsula } from '$lib/figuras/capsula';
	import { direccionBaston } from '$lib/figuras/objetos-kin';
	import { personaje, type NivelDetalle } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import CabezaPersonaje from './CabezaPersonaje.svelte';

	type Esqueleto = ReturnType<typeof esqueleto>;
	type Pieza = { d: string; clase: string };

	let {
		z,
		figura,
		movimiento,
		nivel,
		transform,
		k = 1,
	}: {
		z: Esqueleto;
		figura: Figura;
		movimiento: boolean;
		nivel: NivelDetalle;
		transform: string | undefined;
		k?: number;
	} = $props();

	const M = ESTILO_PERSONAJE.miembro;
	const I = ESTILO_PERSONAJE.indice;

	let p = $derived(personaje(z, figura));
	let encima = $derived(
		(z.brazos[0]![2]![0] - z.hombro[0]) * p.arriba[0]
			+ (z.brazos[0]![2]![1] - z.hombro[1]) * p.arriba[1] > 4,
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

	function pierna(puntos: Punto[], cerca: boolean): Pieza[] {
		const [cadera, rodilla, tobillo, punta] = puntos;
		const pleno = cerca || figura.frente;
		const cuerpo = pleno ? 'piel' : 'lejano';
		const short = pleno ? 'short' : 'short-lejos';
		const salida: Pieza[] = [];
		if (cerca && !figura.frente) {
			salida.push(pieza(cadera, rodilla, M.filetePierna[0], M.filetePierna[1], 'filete'));
			salida.push(pieza(rodilla, tobillo, M.filetePierna[2], M.filetePierna[3], 'filete'));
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
				pieza(P(palma[0], palma[1]), P(palma[2], palma[3]), palma[4], palma[5], clase),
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

	function brazo(puntos: Punto[], cerca: boolean, filete: boolean): Pieza[] {
		const [hombro, codo, mano] = puntos;
		const pleno = cerca || figura.lateral || figura.frente;
		const cuerpo = pleno ? 'piel' : 'lejano';
		const manga = pleno ? 'ropa' : 'ropa-lejos';
		const salida: Pieza[] = [];
		if (cerca && filete) {
			salida.push(pieza(hombro, codo, M.fileteBrazo[0], M.fileteBrazo[1], 'filete'));
			salida.push(pieza(codo, mano, M.fileteBrazo[2], M.fileteBrazo[3], 'filete'));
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

<g transform={transform}>
	{#if figura.frente}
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
