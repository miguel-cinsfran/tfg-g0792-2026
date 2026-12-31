<script lang="ts">
	import type { Component } from 'svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let {
		titulo,
		etiqueta,
		icono: Icono,
		detalle,
		valor,
		numerico = false,
		peligro = false,
		onclick,
		href,
		elemento = $bindable(),
		...rest
	}: {
		titulo: string;
		etiqueta?: string;
		icono?: Component<{ clase?: string }>;
		detalle?: string;
		valor?: string;
		numerico?: boolean;
		peligro?: boolean;
		onclick?: () => void;
		href?: string;
		elemento?: HTMLElement;
		[atributo: string]: unknown;
	} = $props();
</script>

{#snippet contenido()}
	{#if Icono}
		<Icono clase="shrink-0" />
	{/if}
	<span class="flex-1 min-w-0 text-left"><span class="block {peligro ? 'text-error' : ''}">{titulo}</span>{#if detalle !== undefined}<span class="block text-sm text-text-secondary">{detalle}</span>{/if}</span>
	{#if valor !== undefined}
		<span class="flex items-center gap-2 min-w-0">
			<span class="min-w-0 text-right text-text-secondary {numerico ? 'tabular-nums' : ''}">{valor}</span>
		</span>
	{/if}
	<ChevronDerecha tamano="1.25em" clase="{peligro ? 'text-error' : 'text-text-secondary'} shrink-0" />
{/snippet}

{#if href !== undefined}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- el destino lo decide quien llama a la fila -->
	<a {...rest} {href} aria-label={etiqueta} class="fila-configuracion" {onclick} bind:this={elemento}>
		{@render contenido()}
	</a>
{:else}
	<button {...rest} type="button" aria-label={etiqueta} class="fila-configuracion" {onclick} bind:this={elemento}>
		{@render contenido()}
	</button>
{/if}
