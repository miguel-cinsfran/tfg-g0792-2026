<script lang="ts">
	import Reproducir from '$lib/components/iconos/Reproducir.svelte';
	import { configuracion } from '$lib/mensajes/configuracion';

	let {
		nombre,
		detalle,
		icono = true,
		onclick,
	}: {
		nombre: string;
		detalle: string;
		icono?: boolean;
		onclick: () => void;
	} = $props();
</script>

<button
	type="button"
	aria-label={configuracion.audio.etiquetaFila(nombre, detalle)}
	class="fila-configuracion"
	{onclick}
>
	<span class="flex-1 min-w-0 text-left">
		<span class="block break-words">{nombre}</span>
		<span class="block text-sm text-text-secondary">{detalle}</span>
	</span>
	{#if icono}
		<Reproducir tamano="1.25em" clase="text-text-secondary shrink-0" />
	{/if}
</button>
