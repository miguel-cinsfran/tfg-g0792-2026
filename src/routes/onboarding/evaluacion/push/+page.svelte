<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import { obtener, gruposOmitidosPorDolor } from '$lib/onboarding/estado';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';

	// Pruebas que quedan en el orden efectivo: sin anclaje no hay
	// tracción, y el dolor declarado puede saltear más grupos.
	const omitidos = new Set(gruposOmitidosPorDolor());
	const tieneAnclaje = obtener().tiene_anclaje;
	const pruebasRestantes =
		(omitidos.has('PUSH') ? 0 : 1) +
		(tieneAnclaje !== false && !omitidos.has('PULL') ? 1 : 0) +
		(omitidos.has('LEGS') ? 0 : 1) +
		(omitidos.has('CORE') ? 0 : 1);
</script>

<PruebaRepeticiones
	ruta="/onboarding/evaluacion/push"
	titulo={M.onboarding.evaluacion.push.titulo}
	campo="reps_push"
	idFigura="ej-004-push-h-flexion-estandar"
>
	<p class="mt-2">
		{M.onboarding.evaluacion.push.introduccion(pruebasRestantes)}
	</p>

	<p class="mt-2">
		{M.onboarding.evaluacion.push.instruccion}
	</p>
</PruebaRepeticiones>
