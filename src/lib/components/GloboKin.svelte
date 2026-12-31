<script lang="ts">
	import type { Snippet } from 'svelte';

	type Punta = 'izquierda' | 'arriba' | 'abajo';

	let {
		punta,
		altura = null,
		children,
	}: {
		punta: Punta;
		altura?: number | null;
		children: Snippet;
	} = $props();
</script>

<div class="globo" class:arriba={punta === 'arriba'} class:abajo={punta === 'abajo'}>
	{@render children()}
	<span class="cola" aria-hidden="true" style:top={altura !== null && punta === 'izquierda' ? `${altura - 7}px` : undefined}></span>
</div>

<style>
	.globo {
		position: relative;
		width: 100%;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.cola {
		position: absolute;
		left: -7px;
		top: 1.25rem;
		width: 14px;
		height: 14px;
		background: var(--color-surface);
		transform: rotate(45deg);
	}
	.globo.arriba .cola {
		left: calc(50% - 7px);
		top: -7px;
	}
	.globo.abajo .cola {
		left: calc(50% - 7px);
		top: auto;
		bottom: -7px;
	}
	:global(:root[data-tema="contraste"]) .globo {
		border: 2px solid var(--color-borde-bloque);
	}
	:global(:root[data-tema="contraste"]) .cola {
		border-left: 2px solid var(--color-borde-bloque);
		border-bottom: 2px solid var(--color-borde-bloque);
	}
	:global(:root[data-tema="contraste"]) .globo.arriba .cola {
		border-top: 2px solid var(--color-borde-bloque);
		border-bottom: 0;
	}
	:global(:root[data-tema="contraste"]) .globo.abajo .cola {
		border-right: 2px solid var(--color-borde-bloque);
		border-top: 0;
	}
</style>
