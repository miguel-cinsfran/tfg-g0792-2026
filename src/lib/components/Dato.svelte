<script lang="ts">
	import type { Component } from 'svelte';
	import { partirDato } from '$lib/ui/texto';

	let {
		texto,
		icono: Icono,
	}: {
		texto: string;
		icono?: Component<{ tamano?: string; clase?: string }>;
	} = $props();

	let partes = $derived(partirDato(texto));
</script>

<p class="m-0">
	<span class="sr-only">{texto}</span>
	<span aria-hidden="true" class="flex items-center gap-3.5 py-2.5">
		{#if Icono && partes.nombre !== ''}
			<Icono tamano="1.75em" clase="text-text-secondary" />
		{/if}
		<span class="min-w-0 flex-1">
			<span class="block text-[0.95rem] text-text-secondary">{partes.nombre}</span>
			<span class="block text-[1.125rem] font-bold text-text-primary">{partes.valor}</span>
		</span>
	</span>
</p>
