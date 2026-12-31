<script lang="ts">
	import type { Snippet } from 'svelte';
	import { abrirVoz, callarVoz, cerrarVoz } from '$lib/voz/voz-propia';

	let { children }: { children: Snippet } = $props();

	function alOcultarse(): void {
		if (document.hidden) callarVoz();
	}

	// La voz vive solo mientras la pantalla de sesión está montada: se
	// abre al entrar, se calla al pasar a segundo plano y se cierra al
	// salir, incluso si el reloj sigue en la ruta siguiente.
	$effect(() => {
		abrirVoz();
		document.addEventListener('visibilitychange', alOcultarse);
		return () => {
			document.removeEventListener('visibilitychange', alOcultarse);
			cerrarVoz();
		};
	});
</script>

{@render children()}
