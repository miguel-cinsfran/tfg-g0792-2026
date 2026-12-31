<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import ImportarRespaldo from '$lib/components/ImportarRespaldo.svelte';
</script>

<PantallaConfig titulo={M.configuracion.importar.titulo} volverA="/config/tus-datos">
	<p>{M.configuracion.importar.explicacion}</p>
	<ImportarRespaldo etiquetaBoton={M.configuracion.importar.etiquetaBoton} onImportado={() => goto(resolve('/perfil'))} />
</PantallaConfig>
