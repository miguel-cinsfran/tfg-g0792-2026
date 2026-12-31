<script lang="ts">
	import type { Snippet } from 'svelte';

	type Punta = 'izquierda' | 'arriba';

	let {
		punta,
		children,
	}: {
		punta: Punta;
		children: Snippet;
	} = $props();
</script>

<div class="globo" class:arriba={punta === 'arriba'}>
	{@render children()}
	<span class="cola" aria-hidden="true"></span>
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
</style>
