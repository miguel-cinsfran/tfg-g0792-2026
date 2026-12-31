<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import ImportarRespaldo from '$lib/components/ImportarRespaldo.svelte';
</script>

<!-- La copia ya trae el consentimiento aceptado antes, así que no se pide
     la casilla del aviso médico al recuperarla. -->
<PantallaConfig titulo={M.onboarding.disclaimer.respaldoTitulo} volverA={resolve('/onboarding/disclaimer')}>
	<p>{M.onboarding.disclaimer.respaldoCuerpo}</p>
	<ImportarRespaldo
		etiquetaBoton={M.onboarding.disclaimer.respaldoBoton}
		onImportado={() => {
			void goto(resolve('/'), { invalidateAll: true });
		}}
	/>
</PantallaConfig>
