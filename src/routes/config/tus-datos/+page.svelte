<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { exportarConAviso } from '$lib/importar/exportar-con-aviso';
	import { M } from '$lib/mensajes/ui';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';

	let guardando = $state(false);
	let errorEscritura = $state<string | null>(null);

	async function manejarExportar() {
		guardando = true;
		errorEscritura = await exportarConAviso('ERR-DB-READ', M.configuracion.indice.copiaGuardada);
		guardando = false;
	}
</script>

<PantallaConfig titulo={M.configuracion.indice.tusDatos.titulo} volverA="/config">
	<p class="mt-4">{M.configuracion.indice.tusDatos.datosLocales}</p>

	<div class="mt-4 grupo-filas">
		<FilaEnlace
			titulo={M.configuracion.indice.tusDatos.exportarTusDatos}
			onclick={() => void manejarExportar()}
			aria-disabled={guardando || undefined}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.tusDatos.importarDatos}
			onclick={() => goto(resolve('/config/importar'))}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.tusDatos.borrarTodo}
			peligro
			onclick={() => goto(resolve('/config/borrar'))}
		/>
	</div>

	{#if errorEscritura !== null}
		<p>{errorEscritura}</p>
	{/if}
</PantallaConfig>
