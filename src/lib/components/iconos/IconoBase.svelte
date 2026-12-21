<!--
  Único sitio que arma el svg de los íconos: tamaño, clase y
  aria-hidden para que el lector de pantalla los ignore.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		tamano = '1.5em',
		clase = '',
		mancha,
		children,
	}: {
		tamano?: string;
		clase?: string;
		mancha?: string;
		children: Snippet;
	} = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={tamano}
	height={tamano}
	viewBox="0 0 256 256"
	fill="currentColor"
	aria-hidden="true"
	class="shrink-0 {clase}"
>
	{#if mancha !== undefined}
		<path d={mancha} fill="var(--color-icono-fondo)" />
	{/if}
	{@render children()}
</svg>
