<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { FIGURAS } from '$lib/figuras/figuras';
	import { gestoDeId, idDeGesto, type Gesto } from '$lib/figuras/gestos-kin';
	import {
		KIN_DEJA_ID, KIN_RECOGE_ID, KIN_REPOSO_ID, POSICIONES_KIN,
	} from '$lib/figuras/poses-kin';
	import { preferenciaAnunciosGestos, puedeAnunciarGesto } from '$lib/kin/gestos';
	import type { EscenaKin } from '$lib/kin/escena';
	import { M } from '$lib/mensajes/ui';
	import { PLAZO_TOQUE_REPETIDO_MS } from '$lib/navegacion/toque-repetido';
	import { precargar, sonar } from '$lib/sonido/reproducir';
	import type { EventoVozKin } from '$lib/sonido/voces-kin';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';
	import KinConGlobo from './KinConGlobo.svelte';
	import KinVivo from './KinVivo.svelte';

	const DEJAR_MS = 900;
	const EJERCICIO_MS = 4400;
	const INICIO_RECOGER = DEJAR_MS + EJERCICIO_MS;
	const SEGUNDO_TOQUE = DEJAR_MS + EJERCICIO_MS / 2;
	const DURACION_DEMOSTRACION = INICIO_RECOGER + DEJAR_MS;
	const ANCHO_MINIMO = 98;
	const CENTRO_KIN = 50;
	const BORDE_IZQUIERDO_SEMANA = 18;
	const BORDE_DERECHO_SEMANA = 110;

	function cuadroDe(cuadro: string, conSemana: boolean, pila = 0): string {
		const [x, y, ancho, alto] = cuadro.split(/\s+/).map(Number);
		const n = Math.min(Math.max(pila, 0), 6);
		const limite = Math.min(
			x!,
			BORDE_IZQUIERDO_SEMANA,
			n > 0 ? 32 - 5 * (n - 1) : Infinity,
		);
		if (conSemana) {
			return `${limite} ${y} ${BORDE_DERECHO_SEMANA - limite} ${alto}`;
		}
		const izquierda = ancho! >= ANCHO_MINIMO ? x! : CENTRO_KIN - ANCHO_MINIMO / 2;
		if (izquierda <= limite) {
			return ancho! >= ANCHO_MINIMO
				? cuadro
				: `${CENTRO_KIN - ANCHO_MINIMO / 2} ${y} ${ANCHO_MINIMO} ${alto}`;
		}
		const extra = izquierda - limite;
		const anchoBase = ancho! >= ANCHO_MINIMO ? ancho! : ANCHO_MINIMO;
		return `${limite} ${y} ${anchoBase + 2 * extra} ${alto}`;
	}

	let {
		escena,
		texto = escena.texto,
		activa = false,
	}: {
		escena: EscenaKin;
		texto?: string;
		activa?: boolean;
	} = $props();

	let contenedor = $state<HTMLDivElement>();
	let aLaVista = $state(true);
	let turno = $state(0);
	let tramo = $state<'dejar' | 'ejercicio' | 'recoger' | null>(null);
	let idDemostracion = $state('');
	let pedido = $state<{ gesto: string; vez: number; voz?: EventoVozKin } | null>(null);
	let gestoEnCurso = $state<Gesto | null>(null);
	let yaDemostro = $state(false);
	let vezPedido = 0;
	let ultimoToque: number | null = null;
	let movimientoEnEspera = false;
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let segundoMovimiento: ReturnType<typeof setTimeout> | null = null;
	let inicioEjercicio: ReturnType<typeof setTimeout> | null = null;
	let inicioRecoger: ReturnType<typeof setTimeout> | null = null;
	let ultimoAnuncio: number | null = null;
	let gestoDelToque: Gesto | null = null;

	let movimiento = $derived(
		turno === 0 ? escena.saludo : escena.respuestas[turno - 1]?.movimiento ?? escena.saludo,
	);
	let textoVisible = $derived(turno === 0 ? texto : escena.respuestas[turno - 1]?.texto ?? texto);
	let cuadro = $derived.by(() => cuadroDe(cuadroRecortadoDe([
		POSICIONES_KIN[escena.espera]!, POSICIONES_KIN[KIN_DEJA_ID]!,
		...escena.gestos.map((g) => POSICIONES_KIN[g]!),
		...escena.respuestas.flatMap((r) =>
			r.movimiento.tipo === 'demostrar' && FIGURAS[r.movimiento.id]
				? [FIGURAS[r.movimiento.id]!]
				: []),
	]), escena.semana !== undefined, escena.pila));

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
			movimientoEnEspera = false;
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
		if (inicioEjercicio !== null) clearTimeout(inicioEjercicio);
		if (inicioRecoger !== null) clearTimeout(inicioRecoger);
		temporizador = null;
		segundoMovimiento = null;
		inicioEjercicio = null;
		inicioRecoger = null;
		tramo = null;
		movimientoEnEspera = false;
	});

	function anunciarMovimientoPropio(texto: string): void {
		const ahora = Date.now();
		if (!puedeAnunciarGesto(preferenciaAnunciosGestos(), ahora, ultimoAnuncio)) return;
		if (document.querySelector('[aria-modal="true"]') !== null) return;
		ultimoAnuncio = ahora;
		anunciarPolite(texto);
	}

	function alTerminarElMovimiento(): void {
		if (!movimientoEnEspera) return;
		movimientoEnEspera = false;
		if (!aLaVista || !hayMovimiento() || document.hidden) return;
		mover(true);
	}

	function mover(anunciar: boolean): void {
		if (movimiento.tipo === 'demostrar') {
			yaDemostro = true;
			pedido = null;
			if (anunciar) anunciarMovimientoPropio(M.kin.demuestra);
			tramo = 'dejar';
			idDemostracion = movimiento.id;
			inicioEjercicio = setTimeout(() => {
				tramo = 'ejercicio';
				inicioEjercicio = null;
			}, DEJAR_MS);
			inicioRecoger = setTimeout(() => {
				tramo = 'recoger';
				inicioRecoger = null;
			}, INICIO_RECOGER);
			segundoMovimiento = setTimeout(() => {
				sonar('kin-doble-toque-2');
				segundoMovimiento = null;
			}, SEGUNDO_TOQUE);
			temporizador = setTimeout(() => {
				tramo = null;
				temporizador = null;
				alTerminarElMovimiento();
			}, DURACION_DEMOSTRACION);
		} else {
			vezPedido += 1;
			pedido = { gesto: movimiento.id, vez: vezPedido, voz: sonidoPropio };
			if (!anunciar) gestoDelToque = gestoDeId(movimiento.id);
		}
	}

	function activar() {
		const ahora = performance.now();
		if (ultimoToque !== null && ahora - ultimoToque < PLAZO_TOQUE_REPETIDO_MS) return;
		ultimoToque = ahora;
		turno = (turno + 1) % (escena.respuestas.length + 1);
		if (tramo !== null || gestoEnCurso !== null) {
			anunciarPolite(textoVisible);
			ultimoAnuncio = Date.now();
			if (!aLaVista) return;
			sonar(sonidoPropio ?? 'kin-doble-toque-1');
			if (hayMovimiento()) movimientoEnEspera = true;
			return;
		}
		const mueve = aLaVista && hayMovimiento();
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
			&& hayMovimiento();
		if (!tocaBaston) sonar(sonidoPropio ?? 'kin-doble-toque-1');
		if (!hayMovimiento()) return;
		mover(false);
	}

	function alGesto(tipo: Gesto | null): void {
		gestoEnCurso = tipo;
		if (tipo === null) {
			gestoDelToque = null;
			alTerminarElMovimiento();
			return;
		}
		if (tipo === gestoDelToque) {
			gestoDelToque = null;
			return;
		}
		anunciarMovimientoPropio(M.kin.gestos[tipo]);
	}

	$effect(() => () => {
		if (temporizador !== null) clearTimeout(temporizador);
		if (segundoMovimiento !== null) clearTimeout(segundoMovimiento);
		if (inicioEjercicio !== null) clearTimeout(inicioEjercicio);
		if (inicioRecoger !== null) clearTimeout(inicioRecoger);
	});
</script>

<div bind:this={contenedor} data-toques-seguidos>
<Tarima {activa}>
	<KinConGlobo
		texto={textoVisible}
		boton
		nombreBoton={M.inicio.nombreBotonKin(textoVisible)}
		alTocar={activar}
		textoVez={turno}
		reserva={[texto, ...escena.respuestas.map((r) => r.texto)]}
	>
		{#snippet kin()}
			{#if tramo !== null}
				{#if tramo === 'dejar'}
					<FiguraEjercicio
						id={KIN_DEJA_ID}
						panel
						animada
						encuadrar
						cuadroFijo={cuadro}
						pila={escena.pila}
						semana={escena.semana}
						clase="w-full h-auto"
					/>
				{:else if tramo === 'ejercicio'}
					<FiguraEjercicio
						id={idDemostracion}
						panel
						animada
						encuadrar
						cuadroFijo={cuadro}
						bastonEnPiso="detras"
						pila={escena.pila}
						semana={escena.semana}
						clase="w-full h-auto figura-entra"
					/>
				{:else}
					<FiguraEjercicio
						id={KIN_RECOGE_ID}
						panel
						animada
						encuadrar
						cuadroFijo={cuadro}
						pila={escena.pila}
						semana={escena.semana}
						clase="w-full h-auto figura-entra"
					/>
				{/if}
			{:else}
				<KinVivo
					postura="pie"
					espera={escena.espera}
					gestos={escena.gestos}
					{alGesto}
					{cuadro}
					{pedido}
					{aLaVista}
					voz={escena.voz}
					vocesPropias={escena.vocesPropias}
					alEntrar={yaDemostro ? undefined : escena.alEntrar}
					pila={escena.pila}
					semana={escena.semana}
					bastonEnPiso={escena.espera === KIN_REPOSO_ID ? 'delante' : undefined}
					fundidoEntrada={!yaDemostro && escena.alEntrar !== undefined}
					decorativo
				/>
			{/if}
		{/snippet}
	</KinConGlobo>
</Tarima>
</div>
