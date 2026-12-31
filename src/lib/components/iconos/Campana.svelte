<!--
  Icono "bell" de Phosphor (https://phosphoricons.com).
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

	const MANCHA = 'M216,128v29.31l16,17.23A8,8,0,0,1,225.37,187H30.63A8,8,0,0,1,24,174.54l16-17.23V128a88,88,0,0,1,80-87.64V24a8,8,0,0,1,16,0v16.36A88,88,0,0,1,216,128Z';
</script>

<IconoBase {tamano} {clase} mancha={MANCHA}>
	<path d="M216,128a88,88,0,0,0-80-87.64V24a8,8,0,0,0-16,0v16.36A88,88,0,0,0,40,128v29.31L24,174.54A8,8,0,0,0,30.63,187H225.37A8,8,0,0,0,232,174.54L216,157.31ZM64,128a64,64,0,0,1,128,0v26a8,8,0,0,0,2.34,5.65L208,171H48l13.66-11.35A8,8,0,0,0,64,154.65ZM144,196a16,16,0,0,1-32,0Z"/>
</IconoBase>
