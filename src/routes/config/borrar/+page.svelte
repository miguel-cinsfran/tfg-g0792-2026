<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { precargar } from '$lib/sonido/reproducir';
	import { exportarConAviso } from '$lib/importar/exportar-con-aviso';
	import { CODIGO_LECTURA_FALLIDA } from '$lib/errores/mensajes';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';

	let guardando = $state(false);
	let errorEscritura = $state<string | null>(null);

	async function exportarPrimero() {
		guardando = true;
		errorEscritura = await exportarConAviso(
			CODIGO_LECTURA_FALLIDA,
			M.configuracion.indice.copiaGuardada
		);
		guardando = false;
	}

	function seguirSinExportar() {
		precargar('papelera');
		goto(resolve('/config/borrar/confirmar'));
	}
</script>

<PantallaConfig titulo={M.configuracion.borrar.titulo} volverA="/config/tus-datos">
	<p>{M.configuracion.borrar.explicacion}</p>
	<p>{M.configuracion.borrar.sugerenciaExportar}</p>
	{#if errorEscritura !== null}
		<p>{errorEscritura}</p>
	{/if}
	<div class="mt-6 flex flex-col gap-2">
		<Boton variante="secundario" onclick={seguirSinExportar} deshabilitado={guardando}>{M.configuracion.borrar.botonSeguirSinExportar}</Boton>
		<Boton variante="primario" onclick={() => void exportarPrimero()} deshabilitado={guardando}>{M.configuracion.borrar.botonExportarPrimero}</Boton>
	</div>
</PantallaConfig>
