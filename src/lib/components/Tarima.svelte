<script module lang="ts">
	export const CONTEXTO_TARIMA = 'tarima-con-piso';
</script>

<script lang="ts">
	import { setContext, type Snippet } from 'svelte';

	let {
		children,
		pie,
		piso = true,
	}: {
		children: Snippet;
		pie?: Snippet;
		piso?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	setContext(CONTEXTO_TARIMA, piso);
</script>

<!-- El relleno lateral de main se cancela para que la franja llegue a los bordes. -->
<div
	class="tarima -mx-4 mb-4 px-4"
	class:bg-surface={piso}
	class:bg-tarima={!piso}
	class:border-y-2={!piso}
	class:border-borde-bloque={!piso}
	class:py-5={!piso}
	style="--figura-fondo: var(--color-tarima); --figura-apoyo: var(--color-surface-alt); --pista-anillo: var(--color-surface-alt)"
>
	{#if piso}
		<div class="cuerpo">
			<div class="pared bg-tarima" aria-hidden="true"></div>
			{@render children()}
			<div class="plataforma" aria-hidden="true">
				<svg class="cara" viewBox="0 0 412 36" preserveAspectRatio="none">
					<polygon points="34,0 378,0 402,36 10,36" />
				</svg>
				<div class="canto"></div>
			</div>
		</div>
		{#if pie}
			<div class="pie">{@render pie()}</div>
		{/if}
	{:else}
		{@render children()}
	{/if}
</div>

<style>
	.tarima {
		position: relative;
	}
	.cuerpo {
		position: relative;
		isolation: isolate;
		padding-top: 1.25rem;
		padding-bottom: 2rem;
	}
	.pared {
		position: absolute;
		z-index: -2;
		left: -1rem;
		right: -1rem;
		top: 0;
		bottom: calc(2rem + 8px);
		pointer-events: none;
	}
	.plataforma {
		position: absolute;
		z-index: -1;
		left: -1rem;
		right: -1rem;
		bottom: 0;
		pointer-events: none;
	}
	.cara {
		display: block;
		width: 100%;
		height: 2.25rem;
		fill: var(--color-tarima-piso);
		stroke: var(--color-borde-bloque);
		stroke-width: 2;
	}
	.canto {
		height: 0.75rem;
		margin-inline: 10px;
		box-sizing: border-box;
		background: var(--color-tarima-canto);
		border: 2px solid var(--color-borde-bloque);
	}
</style>
