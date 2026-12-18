<!--
  Icono "download-simple" de Phosphor (https://phosphoricons.com).
  Licencia MIT: Copyright (c) 2023 Phosphor Icons.
  Paths copiados inline; sin dependencia npm (la app es offline).
-->
<script lang="ts">
	import IconoBase from './IconoBase.svelte';

	let {
		tamano = '1.5em',
		clase = '',
	}: {
		tamano?: string;
		clase?: string;
	} = $props();

	const MANCHA = 'M216,48V208H40V48A16,16,0,0,1,56,32H200A16,16,0,0,1,216,48Z';
</script>

<IconoBase {tamano} {clase} mancha={MANCHA}>
	<path d="M228,144v64a12,12,0,0,1-12,12H40a12,12,0,0,1-12-12V144a12,12,0,0,1,24,0v52H204V144a12,12,0,0,1,24,0Zm-108.49,8.49a12,12,0,0,0,17,0l40-40a12,12,0,0,0-17-17L140,115V32a12,12,0,0,0-24,0v83L96.49,95.51a12,12,0,0,0-17,17Z" />
</IconoBase>
