<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type { SugerenciaProgresion } from '$lib/motor/progresion-sugerida';
	import CierreSesion from './CierreSesion.svelte';

	let { ...rest }: Omit<ComponentProps<typeof CierreSesion>, 'sugerencias'> = $props();
	let sugerencias = $state<SugerenciaProgresion[] | null>(null);

	export function cambiarSugerencias(nuevo: SugerenciaProgresion[] | null): void {
		sugerencias = nuevo;
	}
</script>

<CierreSesion {...rest} {sugerencias} />
