<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { FIGURAS } from '$lib/figuras/figuras';
	import {
		GESTOS_PIE, GESTOS_SENTADO, idDeGesto, type Gesto,
	} from '$lib/figuras/gestos-kin';
	import { POSICIONES_KIN, KIN_DE_PIE_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
	import { anunciosDeGestosActivados, puedeAnunciarGesto } from '$lib/kin/gestos';
	import { respuestasDeKin, type TemaRespuestaKin } from '$lib/mensajes/saludos-kin';
	import { M } from '$lib/mensajes/ui';
	import { precargar, sonar } from '$lib/sonido/reproducir';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';
	import KinConGlobo from './KinConGlobo.svelte';
	import KinVivo from './KinVivo.svelte';

	type Estado = 'lista' | 'en_curso' | 'descansando';
	type Tema = TemaRespuestaKin | 'saludo';
	const MITAD_DEMOSTRACION = 2200;
	const DURACION_DEMOSTRACION = MITAD_DEMOSTRACION * 2;
	const GESTO_DE_PIE: Record<Tema, string> = {
		ejercicio: '',
		vincha: idDeGesto('pie', 'vincha'),
		lentes: idDeGesto('pie', 'anteojos'),
		ropa: idDeGesto('pie', 'musculos'),
		saludo: idDeGesto('pie', 'saludar'),
	};
	const GESTO_SENTADO: Record<Tema, string> = {
		ejercicio: idDeGesto('sentado', 'estirar'),
		vincha: idDeGesto('sentado', 'vincha'),
		lentes: idDeGesto('sentado', 'anteojos'),
		ropa: idDeGesto('sentado', 'mover-pies'),
		saludo: idDeGesto('sentado', 'saludar'),
	};

	let {
		estado,
		id,
		texto,
		nombreEjercicio = '',
	}: {
		estado: Estado;
		id: string;
		texto: string;
		nombreEjercicio?: string;
	} = $props();

	let turno = $state(0);
	let demostrando = $state(false);
	let fundidoKin = $state(false);
	let pedido = $state<{ gesto: string; vez: number } | null>(null);
	let gestoEnCurso = $state<Gesto | null>(null);
	let vezPedido = 0;
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let segundoMovimiento: ReturnType<typeof setTimeout> | null = null;
	let fundidoTemporizador: ReturnType<typeof setTimeout> | null = null;
	let ultimoAnuncio: number | null = null;

	let postura = $derived<'pie' | 'sentado'>(estado === 'descansando' ? 'sentado' : 'pie');
	let respuestas = $derived(respuestasDeKin(estado, nombreEjercicio));
	let textoVisible = $derived(turno === 0 ? texto : respuestas[turno - 1]?.texto ?? texto);
	let cuadro = $derived.by(() => {
		const espera = postura === 'pie' ? KIN_DE_PIE_ID : KIN_REPOSO_ID;
		const gestos = postura === 'pie' ? GESTOS_PIE : GESTOS_SENTADO;
		return cuadroRecortadoDe([
			POSICIONES_KIN[espera]!,
			...gestos.map((g) => POSICIONES_KIN[g]!),
			...(FIGURAS[id] ? [FIGURAS[id]!] : []),
		]);
	});

	let clave = $derived(`${estado}|${texto}`);
	let claveAnterior: string | null = null;
	$effect(() => {
		if (claveAnterior === null) {
			claveAnterior = clave;
			return;
		}
		if (clave !== claveAnterior) {
			claveAnterior = clave;
			turno = 0;
		}
	});

	$effect(() => {
		precargar('kin-doble-toque-1');
		precargar('kin-doble-toque-2');
	});

	function mostrarFundidoKin(): void {
		fundidoKin = true;
		if (fundidoTemporizador !== null) clearTimeout(fundidoTemporizador);
		fundidoTemporizador = setTimeout(() => {
			fundidoKin = false;
			fundidoTemporizador = null;
		}, 200);
	}

	function activar() {
		turno = (turno + 1) % (respuestas.length + 1);
		anunciarPolite(textoVisible);
		ultimoAnuncio = Date.now();
		sonar('kin-doble-toque-1');
		if (demostrando || gestoEnCurso !== null || !hayMovimiento()) return;
		const temaNuevo: Tema = turno === 0 ? 'saludo' : respuestas[turno - 1]?.tema ?? 'saludo';
		if (temaNuevo === 'ejercicio' && postura === 'pie') {
			demostrando = true;
			segundoMovimiento = setTimeout(() => {
				sonar('kin-doble-toque-2');
				segundoMovimiento = null;
			}, MITAD_DEMOSTRACION);
			temporizador = setTimeout(() => {
				demostrando = false;
				temporizador = null;
				mostrarFundidoKin();
			}, DURACION_DEMOSTRACION);
		} else {
			vezPedido += 1;
			pedido = {
				gesto: postura === 'pie' ? GESTO_DE_PIE[temaNuevo] : GESTO_SENTADO[temaNuevo],
				vez: vezPedido,
			};
		}
	}

	function alGesto(tipo: Gesto | null): void {
		gestoEnCurso = tipo;
		if (tipo === null) return;
		if (!anunciosDeGestosActivados()) return;
		const ahora = Date.now();
		if (!puedeAnunciarGesto(ahora, ultimoAnuncio)) return;
		if (document.querySelector('[aria-modal="true"]') !== null) return;
		ultimoAnuncio = ahora;
		anunciarPolite(M.kin.gestos[tipo]);
	}

	$effect(() => () => {
		if (temporizador !== null) clearTimeout(temporizador);
		if (segundoMovimiento !== null) clearTimeout(segundoMovimiento);
		if (fundidoTemporizador !== null) clearTimeout(fundidoTemporizador);
	});
</script>

<Tarima>
	<KinConGlobo
		texto={textoVisible}
		boton
		nombreBoton={M.inicio.nombreBotonKin(textoVisible)}
		alTocar={activar}
		textoVez={turno}
		reserva={[texto, ...respuestas.map((r) => r.texto)]}
	>
		{#snippet kin()}
			{#if demostrando}
				<FiguraEjercicio
					{id}
					panel
					animada
					encuadrar
					cuadroFijo={cuadro}
					clase="w-full h-auto figura-entra"
				/>
			{:else}
				<KinVivo
					{postura}
					{alGesto}
					{cuadro}
					{pedido}
					fundido={fundidoKin}
					decorativo
				/>
			{/if}
		{/snippet}
	</KinConGlobo>
</Tarima>
