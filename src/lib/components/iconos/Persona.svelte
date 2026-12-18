<!--
  Icono "person-simple-tai-chi" de Phosphor (https://phosphoricons.com).
  Licencia MIT: Copyright (c) 2023 Phosphor Icons.
  Paths copiados inline; sin dependencia npm (la app es offline).
-->
<script lang="ts">
	import IconoBase from './IconoBase.svelte';

	let {
		tamano = '1.5em',
		clase = '',
		relleno = false,
	}: {
		tamano?: string;
		clase?: string;
		relleno?: boolean;
	} = $props();

	const MANCHA = 'M152,48a24,24,0,1,1-24-24A24,24,0,0,1,152,48Z';
</script>

<IconoBase {tamano} {clase} mancha={relleno ? undefined : MANCHA}>
	{#if relleno}
		<path d="M96,48a32,32,0,1,1,32,32A32,32,0,0,1,96,48ZM216,96H40a8,8,0,0,0,0,16h80v28.44L42.65,210.05A8,8,0,0,0,53.35,222l76.2-68.58L176,173.28V216a8,8,0,0,0,16,0V168a8,8,0,0,0-4.85-7.35L136,138.72V112h80a8,8,0,0,0,0-16Z" />
	{:else}
		<path d="M128,84A36,36,0,1,0,92,48,36,36,0,0,0,128,84Zm0-48a12,12,0,1,1-12,12A12,12,0,0,1,128,36Zm100,72a12,12,0,0,1-12,12H140v16.09L188.73,157A12,12,0,0,1,196,168v48a12,12,0,0,1-24,0V175.91l-41.67-17.86L56,224.92A12,12,0,0,1,40,207.08l76-68.42V120H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,108Z" />
	{/if}
</IconoBase>
