<!--
  El botón va antes del h1 en el orden del DOM, no solo en la
  presentación: con lector de pantalla se navega por gestos y la
  posición física es el orden. Regla de docs/convenciones-ui.md.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import BotonVolver from '$lib/components/BotonVolver.svelte';

	let {
		onclick,
		etiqueta,
		children,
	}: {
		onclick: () => void;
		etiqueta?: string;
		children: Snippet;
	} = $props();
</script>

<header class="cabecera flex flex-wrap items-start gap-3 mb-4">
	<BotonVolver {onclick} {etiqueta} />
	{@render children()}
</header>

<style>
	/* La fila envuelve: si la palabra más larga del título no cabe al lado
	   del botón, el h1 entero baja al renglón de abajo en vez de ensanchar
	   la página. Como h1 es un bloque, una sola línea con 0.35rem de padding
	   alto centra el texto con los 48 px del botón: 0.35rem es la mitad de
	   lo que le falta a una línea de 2.3rem para medir los 3rem del botón. */
	.cabecera :global(h1) {
		flex: 1 1 min-content;
		min-width: 0;
		max-width: 100%;
		margin: 0;
		padding-top: 0.35rem;
	}
</style>
