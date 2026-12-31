<script lang="ts">
	import type { Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import type { NivelDetalle } from '$lib/figuras/personaje';
	import CabezaPersonaje from './CabezaPersonaje.svelte';

	type Esqueleto = ReturnType<typeof esqueleto>;

	let {
		z,
		figura,
		movimiento,
		nivel,
		transform,
	}: {
		z: Esqueleto;
		figura: Figura;
		movimiento: boolean;
		nivel: NivelDetalle;
		transform: string | undefined;
	} = $props();

	function pts(linea: Punto[]): string {
		return 'M' + linea.map((q) => q.map((v) => +v.toFixed(1)).join(' ')).join('L');
	}
</script>

<g transform={transform}>
	<path class={figura.frente || figura.lateral ? 'cer' : 'lej'} d={pts(z.brazos[1]!)} />
	<path class={figura.frente ? 'cer' : 'lej'} d={pts(z.piernas[1]!)} />
	<path class="cer" d={pts(z.piernas[0]!)} />
	{#if figura.frente}
		<path
			class="tor"
			d={`${pts([z.s[0]!, z.s[1]!, [z.c[0] - 3, z.c[1]], [z.c[0] + 3, z.c[1]]])}Z`}
		/>
	{:else}
		<path class="tro" d={pts([z.c, z.hombro])} />
	{/if}
	{#if !figura.frente}
		<path class="sep" d={pts(z.brazos[0]!)} />
	{/if}
	<path class="cer" d={pts(z.brazos[0]!)} />
	<CabezaPersonaje {z} f={figura} {movimiento} {nivel} />
</g>

<style>
	path {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.sep {
		stroke: var(--personaje-color-fondo);
		stroke-width: var(--personaje-grosor-separacion);
	}
	.lej {
		stroke: var(--personaje-color-lejano);
		stroke-width: var(--personaje-grosor-lejano);
	}
	.cer {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-cerca);
	}
	.tro {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-tronco);
	}
	.tor {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-torso-frente);
		fill: var(--personaje-color-cuerpo);
	}
</style>
