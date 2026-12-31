<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';
</script>

<PruebaRepeticiones
	ruta="/onboarding/evaluacion/legs"
	titulo={M.onboarding.evaluacion.legs.titulo}
	campo="reps_legs"
	idFigura="ej-040-squat-sentadilla"
>
	<p class="mt-2">
		{M.onboarding.evaluacion.legs.instruccion}
	</p>
</PruebaRepeticiones>
