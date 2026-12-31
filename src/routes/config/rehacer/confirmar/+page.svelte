<script lang="ts">
	import { borrarPerfil } from '$lib/db/perfil';
	import { descartar } from '$lib/stores/sesion.svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { M } from '$lib/mensajes/ui';
	import ConfirmarBorrado from '$lib/components/ConfirmarBorrado.svelte';

	async function borrar() {
		await borrarPerfil();
		descartar();
	}
</script>

<ConfirmarBorrado
	titulo={M.configuracion.rehacerConfirmar.titulo}
	explicacion={M.configuracion.rehacerConfirmar.noSePuedeDeshacer}
	textoConservar={M.configuracion.rehacerConfirmar.botonConservar}
	textoBorrar={M.configuracion.rehacerConfirmar.botonConfirmar}
	volverA="/config/rehacer"
	conservarA="/config/plan"
	{borrar}
	aviso={() => avisar(M.configuracion.rehacerConfirmar.avisoBorrado, 'exito')}
/>
