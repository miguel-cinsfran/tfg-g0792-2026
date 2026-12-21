<!--
  Control de importación de respaldo (.json), reutilizado por config y
  por la bienvenida del onboarding. Encapsula SOLO el control; el
  párrafo de contexto lo pone cada pantalla. Tras éxito, llama a
  `onImportado` y el host decide adónde ir.
-->
<script module lang="ts">
	// Cada instancia recibe un id único para el input.
	let contadorInstancias = 0;
</script>

<script lang="ts">
	import { importarDatos } from '$lib/importar/importar';
	import { descartar } from '$lib/stores/sesion.svelte';
	import { crearError } from '$lib/errores/crear';
	import { textoDeError } from '$lib/errores/texto';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';

	const LIMITE_BYTES = 10 * 1024 * 1024;

	let {
		onImportado,
		etiquetaBoton = M.componentes.importarRespaldo.etiquetaBoton,
		variante = 'primario'
	}: {
		// Llamado tras éxito. El host decide a dónde ir.
		onImportado: () => void;
		etiquetaBoton?: string;
		variante?: 'primario' | 'secundario';
	} = $props();

	contadorInstancias = contadorInstancias + 1;
	const idInput = `archivo-importar-${contadorInstancias - 1}`;

	let archivo = $state<FileList | null>(null);
	let guardando = $state(false);

	async function manejarImportar() {
		const f = archivo?.[0];
		// Validación al pulsar, no al deshabilitar: un botón disabled no
		// da feedback al toque (y TalkBack lo salta).
		if (!f) {
			avisar(M.componentes.importarRespaldo.eligeArchivo, 'error');
			return;
		}
		if (f.size > LIMITE_BYTES) {
			avisar(
				textoDeError(crearError('ERR-IMPORT-TAMANO'), 'ERR-IMPORT-TAMANO'),
				'error'
			);
			return;
		}
		guardando = true;
		try {
			let datos: unknown;
			try {
				datos = JSON.parse(await f.text());
			} catch (e) {
				avisar(textoDeError(e, 'ERR-IMPORT-INVALID'), 'error');
				return;
			}
			await importarDatos(datos);
			descartar();
			avisar(M.componentes.importarRespaldo.datosImportados, 'exito');
			onImportado();
		} catch (e) {
			avisar(textoDeError(e, 'ERR-IMPORT-INVALID'), 'error');
		} finally {
			guardando = false;
		}
	}
</script>

<label id={`${idInput}-etiqueta`} class="block py-2" for={idInput} aria-hidden="true">{M.componentes.importarRespaldo.etiquetaArchivo}</label>
<!-- accept incluye octet-stream: el selector de Android esconde los
     .json que quedaron con MIME genérico (descargas, apps de chat) si
     solo se pide application/json. El contenido se valida igual. -->
<!-- Sin ancho máximo el navegador le da su ancho natural y desborda
     en pantallas angostas o con la letra agrandada. -->
<input
	id={idInput}
	aria-labelledby={`${idInput}-etiqueta`}
	type="file"
	accept="application/json,application/octet-stream,.json"
	bind:files={archivo}
	class="max-w-full"
/>
<!-- El error se muestra via el aviso visible: una sola llamada a
     `avisar` cubre lector + pantalla, no se renderiza inline. -->
<div class="mt-6 flex flex-col gap-2">
	<Boton {variante} onclick={manejarImportar} deshabilitado={guardando}>
		{etiquetaBoton}
	</Boton>
</div>
