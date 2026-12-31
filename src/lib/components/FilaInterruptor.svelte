<script lang="ts">
	import Interruptor from '$lib/components/Interruptor.svelte';

	let {
		nombre,
		etiqueta,
		estado,
		activado,
		onclick
	}: {
		nombre: string;
		etiqueta: string;
		estado: string;
		activado: boolean;
		onclick: () => void;
	} = $props();
</script>

<button type="button" {onclick} aria-label={etiqueta} class="fila-configuracion">
	<span>{nombre}</span>
	<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
		<span class="text-text-secondary break-normal">{estado}</span>
		<Interruptor {activado} />
	</span>
</button>
