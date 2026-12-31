<!--
  Un consejo de Kin la primera vez que se entra en una sección. El id
  decide si toca; el botón final y el cierre marcan el consejo como visto,
  salvo en el primer entrenamiento, donde solo el botón final entra.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { marcarVisto, tocaMostrar, type IdConsejo } from '$lib/consejos-primera-vez/consejos';
	import DialogoKin from './DialogoKin.svelte';
	import Modal from './Modal.svelte';

	type Pagina = { texto: string; gesto?: string };

	let {
		id,
		titulo,
		paginas,
		textoFinal,
		hayPerfil = false,
		marcarAlCerrar = true,
		alCerrar,
		alTerminar
	}: {
		id: IdConsejo;
		titulo: string;
		paginas: Pagina[];
		textoFinal: string;
		hayPerfil?: boolean;
		marcarAlCerrar?: boolean;
		alCerrar?: () => void;
		alTerminar?: () => void;
	} = $props();

	let abierto = $state(untrack(() => tocaMostrar(id, hayPerfil)));

	function cerrar(): void {
		if (marcarAlCerrar) marcarVisto(id);
		abierto = false;
		alCerrar?.();
	}

	function terminar(): void {
		marcarVisto(id);
		abierto = false;
		alTerminar?.();
	}
</script>

{#if abierto}
	<Modal abierto={abierto} {titulo} alCerrar={cerrar}>
		{#snippet acciones()}{/snippet}
		<DialogoKin {paginas} postura="pie" {textoFinal} alTerminar={terminar} />
	</Modal>
{/if}
