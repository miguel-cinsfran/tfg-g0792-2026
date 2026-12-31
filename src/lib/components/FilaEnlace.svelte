<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let {
		titulo,
		etiqueta,
		icono: Icono,
		antes,
		destacado = false,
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
		antes?: Snippet;
		destacado?: boolean;
		detalle?: string | Snippet;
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
	{#if antes}
		{@render antes()}
	{/if}
	<span class="flex-1 min-w-0 text-left"><span class="block {peligro ? 'text-error' : ''} {destacado ? 'font-semibold' : ''} {numerico ? 'tabular-nums' : ''} break-words">{titulo}</span>{#if detalle !== undefined}<span class="block text-sm text-text-secondary">{#if typeof detalle === 'string'}{detalle}{:else}{@render detalle()}{/if}</span>{/if}</span>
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
