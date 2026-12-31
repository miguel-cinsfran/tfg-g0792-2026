<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import AjustesVoz from '$lib/components/AjustesVoz.svelte';
</script>

<PantallaConfig titulo={M.configuracion.audio.voz.titulo} volverA="/config/audio">
	<AjustesVoz />
</PantallaConfig>
