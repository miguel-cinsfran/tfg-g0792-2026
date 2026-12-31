<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { FIGURAS } from '$lib/figuras/figuras';
	import { gestoDeId, idDeGesto, type Gesto } from '$lib/figuras/gestos-kin';
	import { KIN_BASTON_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
	import { preferenciaAnunciosGestos, puedeAnunciarGesto } from '$lib/kin/gestos';
	import type { EscenaKin } from '$lib/kin/escena';
	import { M } from '$lib/mensajes/ui';
	import { precargar, sonar } from '$lib/sonido/reproducir';
	import type { EventoVozKin } from '$lib/sonido/voces-kin';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';
	import KinConGlobo from './KinConGlobo.svelte';
	import KinVivo from './KinVivo.svelte';

	const MITAD_DEMOSTRACION = 2200;
	const DURACION_DEMOSTRACION = MITAD_DEMOSTRACION * 2;
	const ANCHO_MINIMO = 98;
	const CENTRO_KIN = 50;
	const BORDE_IZQUIERDO_SEMANA = 18;
	const BORDE_DERECHO_SEMANA = 110;

	function cuadroDe(cuadro: string, conSemana: boolean): string {
		const [x, y, ancho, alto] = cuadro.split(/\s+/).map(Number);
		if (conSemana) {
			const izquierda = Math.min(x!, BORDE_IZQUIERDO_SEMANA);
			return `${izquierda} ${y} ${BORDE_DERECHO_SEMANA - izquierda} ${alto}`;
		}
		return ancho! >= ANCHO_MINIMO
			? cuadro
			: `${CENTRO_KIN - ANCHO_MINIMO / 2} ${y} ${ANCHO_MINIMO} ${alto}`;
	}

	let {
		escena,
		texto = escena.texto,
	}: {
		escena: EscenaKin;
		texto?: string;
	} = $props();

	let contenedor = $state<HTMLDivElement>();
	let aLaVista = $state(true);
	let turno = $state(0);
	let demostrando = $state(false);
	let idDemostracion = $state('');
	let fundidoKin = $state(false);
	let pedido = $state<{ gesto: string; vez: number; voz?: EventoVozKin } | null>(null);
	let gestoEnCurso = $state<Gesto | null>(null);
	let vezPedido = 0;
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let segundoMovimiento: ReturnType<typeof setTimeout> | null = null;
	let fundidoTemporizador: ReturnType<typeof setTimeout> | null = null;
	let ultimoAnuncio: number | null = null;
	let gestoDelToque: Gesto | null = null;

	let movimiento = $derived(
		turno === 0 ? escena.saludo : escena.respuestas[turno - 1]?.movimiento ?? escena.saludo,
	);
	let textoVisible = $derived(turno === 0 ? texto : escena.respuestas[turno - 1]?.texto ?? texto);
	let cuadro = $derived.by(() => cuadroDe(cuadroRecortadoDe([
		POSICIONES_KIN[escena.espera]!,
		...escena.gestos.map((g) => POSICIONES_KIN[g]!),
		...escena.respuestas.flatMap((r) =>
			r.movimiento.tipo === 'demostrar' && FIGURAS[r.movimiento.id]
				? [FIGURAS[r.movimiento.id]!]
				: []),
	]), escena.semana !== undefined));

	let sonidoPropio = $derived(escena.respuestas[turno - 1]?.sonido);
	let clave = $derived(`${escena.clave}|${texto}`);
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
		precargar('kin-baston');
		for (const r of escena.respuestas) {
			if (r.sonido) precargar(r.sonido);
		}
	});

	$effect(() => {
		const elemento = contenedor;
		if (!elemento || typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver((entradas) => {
			aLaVista = (entradas[0]?.intersectionRatio ?? 0) >= 0.5;
		}, { threshold: 0.5 });
		observador.observe(elemento);
		return () => observador.disconnect();
	});

	$effect(() => {
		if (aLaVista) return;
		if (temporizador !== null) clearTimeout(temporizador);
		if (segundoMovimiento !== null) clearTimeout(segundoMovimiento);
		if (fundidoTemporizador !== null) clearTimeout(fundidoTemporizador);
		temporizador = null;
		segundoMovimiento = null;
		fundidoTemporizador = null;
		demostrando = false;
		fundidoKin = false;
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
		turno = (turno + 1) % (escena.respuestas.length + 1);
		const mueve = aLaVista && !demostrando && gestoEnCurso === null && hayMovimiento();
		const movimientoAnunciado = mueve && preferenciaAnunciosGestos() !== 'ninguno'
			? movimiento.tipo === 'demostrar'
				? M.kin.demuestra
				: M.kin.gestos[gestoDeId(movimiento.id)!]
			: null;
		anunciarPolite(movimientoAnunciado === null
			? textoVisible
			: `${textoVisible} ${movimientoAnunciado}.`);
		ultimoAnuncio = Date.now();
		if (!aLaVista) return;
		const tocaBaston = movimiento.tipo === 'gesto'
			&& movimiento.id === idDeGesto('baston', 'toques')
			&& !demostrando && gestoEnCurso === null && hayMovimiento();
		if (!tocaBaston) sonar(sonidoPropio ?? 'kin-doble-toque-1');
		if (demostrando || gestoEnCurso !== null || !hayMovimiento()) return;
		if (movimiento.tipo === 'demostrar') {
			demostrando = true;
			idDemostracion = movimiento.id;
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
			pedido = { gesto: movimiento.id, vez: vezPedido, voz: sonidoPropio };
			gestoDelToque = gestoDeId(movimiento.id);
		}
	}

	function alGesto(tipo: Gesto | null): void {
		gestoEnCurso = tipo;
		if (tipo === null) {
			gestoDelToque = null;
			return;
		}
		if (tipo === gestoDelToque) {
			gestoDelToque = null;
			return;
		}
		const ahora = Date.now();
		if (!puedeAnunciarGesto(preferenciaAnunciosGestos(), ahora, ultimoAnuncio)) return;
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

<div bind:this={contenedor}>
<Tarima>
	<KinConGlobo
		texto={textoVisible}
		boton
		nombreBoton={M.inicio.nombreBotonKin(textoVisible)}
		alTocar={activar}
		textoVez={turno}
		reserva={[texto, ...escena.respuestas.map((r) => r.texto)]}
	>
		{#snippet kin()}
			{#if demostrando}
				<FiguraEjercicio
					id={idDemostracion}
					panel
					animada
					encuadrar
					cuadroFijo={cuadro}
					bastonEnPiso={escena.espera === KIN_BASTON_ID}
					pila={escena.pila}
					semana={escena.semana}
					clase="w-full h-auto figura-entra"
				/>
			{:else}
				<KinVivo
					postura="pie"
					espera={escena.espera}
					gestos={escena.gestos}
					{alGesto}
					{cuadro}
					{pedido}
					fundido={fundidoKin}
					{aLaVista}
					voz={escena.voz}
					vocesPropias={escena.vocesPropias}
					alEntrar={escena.alEntrar}
					pila={escena.pila}
					semana={escena.semana}
					fundidoEntrada={escena.alEntrar !== undefined}
					decorativo
				/>
			{/if}
		{/snippet}
	</KinConGlobo>
</Tarima>
</div>
