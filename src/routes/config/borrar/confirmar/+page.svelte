<script lang="ts">
	import { restablecerBase } from '$lib/db/perfil';
	import { descartar } from '$lib/stores/sesion.svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { M } from '$lib/mensajes/ui';
	import ConfirmarBorrado from '$lib/components/ConfirmarBorrado.svelte';

	async function borrar() {
		// Borra las cinco tablas en una sola transacción. La
		// preferencia de sonido (localStorage) no es dato del usuario
		// y queda fuera.
		await restablecerBase();
		descartar();
	}
</script>

<ConfirmarBorrado
	titulo={M.configuracion.borrarConfirmar.titulo}
	explicacion={M.configuracion.borrarConfirmar.explicacion}
	textoConservar={M.configuracion.borrarConfirmar.botonConservar}
	textoBorrar={M.configuracion.borrarConfirmar.botonConfirmar}
	volverA="/config/borrar"
	conservarA="/config/tus-datos"
	{borrar}
	aviso={() => avisar(M.configuracion.borrarConfirmar.avisoBorrado, 'exito', 'papelera')}
/>
