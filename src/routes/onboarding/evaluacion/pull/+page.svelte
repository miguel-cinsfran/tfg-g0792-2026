<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';
</script>

<PruebaRepeticiones
	ruta="/onboarding/evaluacion/pull"
	titulo={M.onboarding.evaluacion.pull.titulo}
	campo="reps_pull"
	idFigura="ej-020-pull-h-remo-suspension"
>
	<p class="mt-2">
		{M.onboarding.evaluacion.pull.instruccion}
	</p>
</PruebaRepeticiones>
