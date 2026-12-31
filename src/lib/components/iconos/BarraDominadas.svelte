<!--
  Barra de dominadas: dos postes y una barra, con el mismo peso de trazo
  que los demás íconos de la ficha.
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

	const MANCHA = 'M40,80H216V208H40Z';
</script>

<IconoBase {tamano} {clase} mancha={MANCHA}>
	<path d="M40,36A12,12,0,0,1,52,48V68H204V48a12,12,0,0,1,24,0V208a12,12,0,0,1-24,0V92H52V208a12,12,0,0,1-24,0V48A12,12,0,0,1,40,36Z"/>
</IconoBase>
