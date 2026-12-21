<script lang="ts">
	import { anunciarEnTurno, anunciarYa } from '$lib/a11y/anunciar-ya';
	import { sonar } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import { textoParaLector } from '$lib/sesion/cuenta-hablada';
	import { avisoDelDescanso, type DatosSiguiente } from '$lib/sesion/anuncios-de-serie';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import AnilloTiempo from './AnilloTiempo.svelte';

	let {
		segundos,
		alTerminar,
		etiqueta = M.componentes.temporizador.descanso,
		alAviso,
		alEstado,
		restantesIniciales,
		corridosIniciales,
		aviso_segundos = 3,
		reloj = true,
		pausado = false,
		cuentaLargada = false,
		siguiente = null,
		anuncioDelSegundo = avisoDelDescanso,
	}: {
		segundos: number;
		alTerminar?: (restantes?: number) => void;
		etiqueta?: string;
		alAviso?: () => void;
		alEstado?: (restantes: number, corridos: number) => void;
		restantesIniciales?: number;
		corridosIniciales?: number;
		aviso_segundos?: number;
		reloj?: boolean;
		pausado?: boolean;
		cuentaLargada?: boolean;
		siguiente?: DatosSiguiente | null;
		anuncioDelSegundo?: (
			total: number,
			restantes: number,
			corridos: number,
			siguiente: DatosSiguiente | null,
		) => string | null;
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

	// El ancla guarda el instante y el número que correspondía entonces.
	// Cada latido mide los segundos enteros pasados desde ahí, así que el
	// número es el mismo aunque la app esté frenada, dormida u oculta.
	// svelte-ignore state_referenced_locally
	let ancla = {
		tiempo: Date.now(),
		restantes: restantesIniciales ?? segundos,
		corridos: corridosIniciales ?? 0,
	};
	let estuvoPausado = false;
	let fraccionPausa = 0;

	// La pausa conserva la fase del segundo: al soltarla el ancla se mueve
	// al instante de la reanudación menos la fracción ya corrida, así que
	// el primer latido de vuelta descuenta como cualquier otro.
	$effect(() => {
		if (pausado) {
			if (!estuvoPausado) fraccionPausa = (Date.now() - ancla.tiempo) % 1000;
			estuvoPausado = true;
		} else if (estuvoPausado) {
			ancla = {
				tiempo: Date.now() - fraccionPausa,
				restantes: untrack(() => restantes),
				corridos: untrack(() => corridos),
			};
			estuvoPausado = false;
		}
	});

	// Suma segundos al descanso en curso (botón "+30 segundos" de la
	// sesión). Devuelve el restante nuevo para anunciarlo. Lo ya dicho por
	// debajo del nuevo restante vuelve a estar disponible, y el aviso de
	// los tres segundos también.
	export function agregarSegundos(n: number): number {
		restantes += n;
		ancla.restantes += n;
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

	// Qué se dice en cada segundo lo decide la función que recibe.
	// `dichos` evita repetir un segundo ya anunciado: al sumar tiempo la
	// cuenta vuelve a pasar por valores que ya sonaron.
	const dichos = new SvelteSet<number>();
	let pulso = 0;

	$effect(() => {
		const id = setInterval(() => {
			if (pausado) return;
			const pasados = Math.floor((Date.now() - ancla.tiempo) / 1000);
			if (pasados <= 0) return;
			const reales = ancla.restantes - pasados;
			const visibles = Math.max(0, reales);
			// Varios latidos caen en el mismo segundo: solo el que cambia
			// el número suena, anuncia y se guarda. El negativo es solo
			// para alTerminar; lo demás nunca baja de cero.
			if (visibles === restantes && reales > 0) return;
			restantes = visibles;
			corridos = ancla.corridos + pasados;
			if (restantes >= 1 && restantes <= aviso_segundos && !avisoDisparado) {
				avisoDisparado = true;
				alAviso?.();
			}
			const texto = anuncioDelSegundo(duracion, restantes, corridos, siguiente);
			if (texto !== null && !dichos.has(restantes)) {
				dichos.add(restantes);
				// Los números finales caen en su segundo; los hitos
				// esperan a que el lector termine lo que está leyendo.
				if (restantes <= 5) anunciarYa(texto);
				else anunciarEnTurno(texto);
			}
			// El tic acompaña a la cuenta en el mismo latido. En
			// automático los tres últimos segundos suenan distintos.
			if (corriendo && restantes > 0) {
				if (cuentaLargada && restantes <= 3) sonar('cuenta-largada');
				else if (reloj) sonar(pulso % 2 === 0 ? 'tic' : 'tac');
			}
			pulso++;
			alEstado?.(restantes, corridos);
			if (reales <= 0) {
				clearInterval(id);
				corriendo = false;
				alTerminar?.(reales);
			}
		}, 250);
		return () => clearInterval(id);
	});
</script>

<p class="m-0">
	<AnilloTiempo {duracion} {restantes} />
	<span class="sr-only">
		{textoParaLector(etiqueta, duracion, restantes, pausado)}
	</span>
</p>
