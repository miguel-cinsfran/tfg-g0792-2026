<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { anunciarYa } from '$lib/a11y/anunciar-ya';
	import { sonar } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import { anuncioDeCuenta, textoParaLector } from '$lib/sesion/cuenta-hablada';
	import { SvelteSet } from 'svelte/reactivity';

	let {
		segundos,
		alTerminar,
		etiqueta = M.componentes.temporizador.descanso,
		alAviso,
		alSegundo,
		alEstado,
		restantesIniciales,
		corridosIniciales,
		aviso_segundos = 3,
		reloj = true,
		pausado = false,
	}: {
		segundos: number;
		alTerminar?: (restantes?: number) => void;
		etiqueta?: string;
		alAviso?: () => void;
		alSegundo?: (corridos: number) => boolean | void;
		alEstado?: (restantes: number, corridos: number) => void;
		restantesIniciales?: number;
		corridosIniciales?: number;
		aviso_segundos?: number;
		reloj?: boolean;
		pausado?: boolean;
	} = $props();

	// `segundos` se captura al montar: cada descanso nace con su duración
	// y un cambio del padre NO resetea la cuenta. Si hay valores guardados
	// de la serie en curso, el descanso sigue por ahí al volver de una
	// ventana. Para reiniciar se remonta el componente.
	// svelte-ignore state_referenced_locally
	let restantes = $state(restantesIniciales ?? segundos);
	// svelte-ignore state_referenced_locally
	let corridos = $state(corridosIniciales ?? 0);

	// Los hitos se calculan con la duración mayor: al alargar el descanso
	// pueden seguir cayendo hitos de la duración inicial.
	// svelte-ignore state_referenced_locally
	let duracion = $state(restantesIniciales !== undefined ? Math.max(segundos, restantesIniciales) : segundos);

	// Suma segundos al descanso en curso (botón "+30 segundos" de la
	// sesión). Devuelve el restante nuevo para anunciarlo. Lo ya dicho por
	// debajo del nuevo restante vuelve a estar disponible, y el aviso de
	// los tres segundos también.
	export function agregarSegundos(n: number): number {
		restantes += n;
		duracion = Math.max(duracion, restantes);
		for (const segundo of dichos) {
			if (segundo < restantes) dichos.delete(segundo);
		}
		avisoDisparado = false;
		alEstado?.(restantes, corridos);
		return restantes;
	}
	let avisoDisparado = $state(false);
	let corriendo = $state(true);

	// Qué se dice en cada segundo lo decide cuenta-hablada, igual que en
	// el piloto. `dichos` evita repetir un segundo ya anunciado: al sumar
	// tiempo la cuenta vuelve a pasar por valores que ya sonaron.
	const dichos = new SvelteSet<number>();

	$effect(() => {
		const id = setInterval(() => {
			if (pausado) return;
			restantes--;
			corridos++;
			// Si el descanso ya anunció lo que sigue, ese aviso manda:
			// el hito de este mismo segundo no se dice.
			const loQueSigueDicho = alSegundo?.(corridos) === true;
			if (restantes === aviso_segundos && !avisoDisparado) {
				avisoDisparado = true;
				alAviso?.();
			}
			const texto = anuncioDeCuenta(duracion, restantes, { soloFinal: false });
			if (!loQueSigueDicho && texto !== null && !dichos.has(restantes)) {
				dichos.add(restantes);
				// Los últimos números tienen que oírse en su segundo;
				// los hitos solo informan y esperan su turno.
				if (restantes <= 5) anunciarYa(texto);
				else anunciarPolite(texto);
			}
			alEstado?.(restantes, corridos);
			if (restantes <= 0) {
				clearInterval(id);
				corriendo = false;
				alTerminar?.(restantes);
			}
		}, 1000);
		return () => clearInterval(id);
	});

	$effect(() => {
		if (!reloj) return;
		let pulso = 0;
		const id = setInterval(() => {
			if (corriendo && !pausado && restantes > 0) sonar(pulso % 2 === 0 ? 'tic' : 'tac');
			pulso++;
		}, 1000);
		return () => clearInterval(id);
	});
</script>

<p class="text-2xl font-bold font-mono text-text-primary">
	<span class="tabular-nums" aria-hidden="true">
		{M.componentes.temporizador.contador(etiqueta, restantes)}
	</span>
	<span class="sr-only">
		{textoParaLector(etiqueta, duracion, restantes, pausado)}
	</span>
</p>
