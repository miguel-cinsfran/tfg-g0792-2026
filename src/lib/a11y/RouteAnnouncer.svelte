<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { anunciarPolite } from './live-region';
	import { consumirSupresionAnuncioDeRuta, reaplicarFocoPendiente } from './foco';

	afterNavigate(async (nav) => {
		// Tras el tick la página nueva ya aplicó su <title>.
		await tick();
		// El anunciador propio de SvelteKit no se apaga por configuración y
		// duplicaría el anuncio en modo assertive: se lo oculta al lector.
		document.getElementById('svelte-announcer')?.setAttribute('aria-hidden', 'true');
		// En carga en frío SvelteKit resetea el foco después del $effect de
		// la página; aquí ya terminó, así que se reaplica el foco al h1.
		const focoQuedo = reaplicarFocoPendiente();
		// Si el foco quedó en el h1, el lector ya leyó el título.
		if (consumirSupresionAnuncioDeRuta() && focoQuedo) return;
		const ruta = nav.to?.url.pathname ?? '';
		const titulo = document.title || `Navegado a ${ruta}`;
		anunciarPolite(titulo);
	});
</script>
