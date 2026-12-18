<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import Guia from '$lib/components/Guia.svelte';
	import type { EstadoSerie } from '$lib/sesion/recorrido';

	let { paso, total }: { paso: number; total: number } = $props();
	let grupos = $derived<EstadoSerie[][]>([
		Array.from({ length: total }, (_, i): EstadoSerie =>
			i < paso - 1 ? 'hecha' : i === paso - 1 ? 'actual' : 'falta',
		),
	]);
</script>

<p class="mb-3 text-sm text-text-secondary">
	{M.componentes.progresoOnboarding.pasoDe(paso, total)}
</p>

<Guia grupos={grupos} clase="w-full" />
