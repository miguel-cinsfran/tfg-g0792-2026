<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { precargar } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';

	function continuar() {
		precargar('listo');
		goto(resolve('/config/rehacer/confirmar'));
	}
</script>

<PantallaConfig titulo={M.configuracion.rehacer.titulo} volverA="/config/plan">
	<p>{M.configuracion.rehacer.explicacion}</p>
	<div class="mt-6 flex flex-col gap-2">
		<Boton variante="primario" onclick={continuar}>{M.configuracion.rehacer.botonContinuar}</Boton>
	</div>
</PantallaConfig>
