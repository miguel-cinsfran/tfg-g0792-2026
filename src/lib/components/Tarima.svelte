<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<!-- El relleno lateral de main se cancela para que la franja llegue a los bordes. -->
<div
	class="-mx-4 mb-4 border-y-2 border-borde-bloque bg-tarima px-4 py-5"
	style="--figura-fondo: var(--color-tarima); --figura-apoyo: var(--color-surface-alt); --pista-anillo: var(--color-surface-alt)"
>
	{@render children()}
</div>
