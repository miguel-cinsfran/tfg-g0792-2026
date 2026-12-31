<script lang="ts">
	import type { Component } from 'svelte';
	import { partirDato } from '$lib/ui/texto';

	let {
		texto,
		icono: Icono,
		lleno,
		grande = false,
	}: {
		texto: string;
		icono?: Component<{ tamano?: string; clase?: string; lleno?: boolean }>;
		lleno?: boolean;
		grande?: boolean;
	} = $props();

	let partes = $derived(partirDato(texto));
	let numero = $derived(/^(\d+)(?:\s+(.+))?$/.exec(partes.valor));
</script>

<p class="m-0">
	<span class="sr-only">{texto}</span>
	<span aria-hidden="true" class="flex items-center gap-3.5 {grande ? '' : 'py-2.5'}">
		{#if Icono && !grande && partes.nombre !== ''}
			<Icono tamano="1.75em" clase="text-text-secondary" {...(lleno === undefined ? {} : { lleno })} />
		{/if}
		<span class="min-w-0 flex-1">
			{#if partes.nombre === ''}
				<span class="block text-base text-text-primary">{partes.valor}</span>
			{:else if grande}
				<span class="flex items-center gap-2.5">
					{#if numero}
						<span class="text-[2.75rem] leading-none font-extrabold tabular-nums text-text-primary">{numero[1]}</span>
					{:else}
						<span class="text-2xl font-bold text-text-primary">{partes.valor}</span>
					{/if}
					{#if Icono}
						<Icono tamano="1.75em" clase="text-text-secondary" {...(lleno === undefined ? {} : { lleno })} />
					{/if}
				</span>
				{#if numero && numero[2]}
					<span class="block mt-1 text-base font-semibold text-text-primary">{numero[2]}</span>
				{/if}
				<span class="block mt-2 text-[0.95rem] text-text-secondary">{partes.nombre}</span>
			{:else}
				<span class="block text-[0.95rem] text-text-secondary">{partes.nombre}</span>
				<span class="block text-[1.125rem] font-bold text-text-primary">{partes.valor}</span>
			{/if}
		</span>
	</span>
</p>
