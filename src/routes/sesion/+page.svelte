<script lang="ts">
	import { liveQuery } from 'dexie';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { obtenerEstadosTodos } from '$lib/db/estado';
	import { obtenerHistorial, obtenerUltimaSesion } from '$lib/db/sesiones';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { textoDeError } from '$lib/errores/texto';
	import { M, formatearDuracionSesion } from '$lib/mensajes/ui';
	import { esSesionDeChequeo } from '$lib/motor/chequeo';
	import { ejercicioDeUltimaSerie, duracionDescansoPendiente } from '$lib/motor/serie';
	import { registrarReporte, buscarSustitutoDelReporte, type ResultadoReporte } from '$lib/sesion/reporte-dolor';
	import { calcularDatosDeCierre, type SonidoDeCierre } from '$lib/sesion/datos-de-cierre';
	import { recorrido } from '$lib/sesion/recorrido';
	import { datosSiguientesDe, textoEnSerie, textoEnSerieSinNombre } from '$lib/sesion/anuncios-de-serie';
	import { avisarSesion, limpiarAvisoSesion } from '$lib/sesion/aviso-de-sesion';
	import { obtenerVistaPrevia, type VistaPrevia } from '$lib/motor/vista-previa';
	import { type SugerenciaProgresion } from '$lib/motor/progresion-sugerida';
	import { rules } from '$lib/motor/reglas';
	import { type ProgresoSemanal } from '$lib/ui/progreso-semanal';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { vibrar } from '$lib/haptica/vibrar';
	import { sonar } from '$lib/sonido/reproducir';
	import { anunciarError } from '$lib/errores/anunciar';
	import { guardarError } from '$lib/errores/registro';
	import {
		obtenerSesion,
		comenzar,
		restaurar,
		completarSerie,
		omitirEjercicio,
		sustituir,
		cancelar,
		descartar,
		cerrar,
	} from '$lib/stores/sesion.svelte';
	import { obtenerSesionEnCurso } from '$lib/db/sesion-en-curso';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import CierreSesion from '$lib/components/CierreSesion.svelte';
	import DescansoSesion from '$lib/components/DescansoSesion.svelte';
	import DolorSesion from '$lib/components/DolorSesion.svelte';
	import EjercicioSesion from '$lib/components/EjercicioSesion.svelte';
	import PostSerieSesion from '$lib/components/PostSerieSesion.svelte';
	import type { SesionCompletada, SesionEnCurso, EstadoEjercicio, Ejercicio, EjercicioPlanificado, Zona } from '$lib/motor/schema';
	import type { Sustituto } from '$lib/motor/dolor';
	import {
		siguienteSubvista,
		armarEventoCerrarSerie,
		type Evento,
		type Subvista as SubvistaMaquina,
		type Contexto,
		type OrigenDolor,
	} from '$lib/sesion/fases';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { leerSegundosDePreparacion } from '$lib/sesion/ajustes-sesion';
	import { accionDePantalla, type AccionFoco } from '$lib/sesion/foco-sesion';
	import ControlPiloto from '$lib/components/ControlPiloto.svelte';
	import MusicaSesion from '$lib/components/MusicaSesion.svelte';

	// El h1 dice dónde estás: en ejercicio, el nombre del ejercicio;
	// en descanso, Descanso; al reportar dolor, Reportar dolor; al
	// corregir, Corregir cantidad. El foco cae ahí al cambiar de fase.
	let refFase = $state<HTMLElement>();
	// Mientras se guarda o si falla, el cierre no tiene resultado que
	// sirva de título: este h1 mantiene el lugar y recibe el foco al fallar.
	let refTitulo = $state<HTMLElement>();
	let subvista = $state<SubvistaMaquina>('EJERCICIO');
	// El respaldo se consulta una vez; hasta que llegue no se genera plan.
	let respaldoResuelto = $state(false);
	let repsReales = $state(0);
	let ajustando = $state(false);
	// En DESCANSO, reemplaza el Temporizador por un Contador para corregir
	// la última serie. Al confirmar, vuelve al descanso.
	let modoAjusteDescanso = $state(false);
	let rirSeleccionado: string | null = $state(null);
	let errorEsfuerzo: string | null = $state(null);
	let errorGeneracion = $state<string | null>(null);
	let completada = $state<SesionCompletada | null>(null);
	let recorridoCierre = $state<ReturnType<typeof recorrido> | null>(null);
	let cerrando = $state(false);
	let errorCerrar = $state<string | null>(null);
	// Cierre natural en automático: el resultado se dice al guardar.
	let cierreAutomaticoNatural = false; let sonidoCierre = $state<SonidoDeCierre>(null);
	let rachaCierre = $state<number | null>(null);
	let vistaPreviaCierre = $state<VistaPrevia | null>(null);
	// Progreso de la semana en curso al cierre, calculado con historial fresco.
	let progresoCierre = $state<ProgresoSemanal | null>(null);
	let zonasDolor = $state<Zona[]>([]);
	let reportandoDolor = $state(false);
	let errorDolor = $state<string | null>(null);
	let sustitutoPropuesto = $state<Sustituto | null>(null);
	// null = no se calcularon (sesión no fue de chequeo o no se cerró).
	let sugerenciasProgresion = $state<SugerenciaProgresion[] | null>(null);
	// El bloqueo persistente sale UNA vez por reporte; al revisar las
	// zonas y confirmar de nuevo, se amplía en vez de duplicar.
	let zonasYaBloqueadas = $state<Zona[]>([]);
	// Desde donde se abrió el reporte de dolor: cancelar vuelve ahí;
	// null fuera del flujo (invariante que mantiene transicionar).
	let origenDolor = $state<OrigenDolor | null>(null);
	let estadosParaSustituir: EstadoEjercicio[] | null = null;

	let perfil = $state<Awaited<ReturnType<typeof obtenerPerfil>> | null | undefined>(undefined);
	let estados = $state<Awaited<ReturnType<typeof obtenerEstadosTodos>> | undefined>(undefined);
	let historial = $state<Awaited<ReturnType<typeof obtenerHistorial>> | undefined>(undefined);
	// null = sin sesiones; undefined = cargando.
	let ultimaSesion = $state<Awaited<ReturnType<typeof obtenerUltimaSesion>> | null | undefined>(undefined);

	$effect(() => {
		const sub = liveQuery(() => obtenerPerfil()).subscribe({
			next: (v) => { perfil = v ?? null; },
			error: (e) => { errorGeneracion = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerEstadosTodos()).subscribe({
			next: (v) => { estados = v; },
			error: (e) => { errorGeneracion = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerHistorial()).subscribe({
			next: (v) => { historial = v; },
			error: (e) => { errorGeneracion = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerUltimaSesion()).subscribe({
			next: (v) => { ultimaSesion = v ?? null; },
			error: (e) => { errorGeneracion = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	// Respaldo: se consulta UNA vez al entrar. Si hay una sesión vigente
	// y no hay otra en memoria, se restaura sin pantalla intermedia. Si la
	// lectura falla, seguimos como si no hubiera.
	$effect(() => {
		obtenerSesionEnCurso(Date.now()).then(
			(r) => {
				respaldoResuelto = true;
				if (r === null || obtenerSesion() !== null) return;
				restaurar(r.sesion);
				alEntrarALaSesion(r.sesion);
			},
			() => {
				respaldoResuelto = true;
			},
		);
	});

	// Al entrar con una sesión empezada se dice dónde sigue y se rearman
	// los ajustes. La sesión se captura al montar: el store cambia en cada
	// serie y no debe reiniciar el piloto.
	const sesionAlMontar = obtenerSesion();
	$effect(() => {
		if (sesionAlMontar !== null) alEntrarALaSesion(sesionAlMontar);
		return () => piloto.salirDeLaPantalla();
	});

	function alEntrarALaSesion(s: SesionEnCurso): void {
		limpiarAvisoSesion();
		const datos = datosSiguientesDe(s);
		const frase = datos === null ? '' : textoEnSerie(datos);
		if (piloto.modo() === 'manual') {
			piloto.entrarALaPantalla(s);
			vibrar('inicio');
			sonar('inicio-serie');
			if (datos !== null) {
				avisarSesion(`${M.sesion.avisoReanudada} ${textoEnSerieSinNombre(datos)}.`, {
					demora: 1000,
					turno: 'espera',
				});
			}
		} else {
			piloto.entrarALaPantalla(
				s,
				M.sesion.anuncioPreparacionSerie(frase, leerSegundosDePreparacion()),
			);
		}
	}

	// Punto único de consumo de la máquina: los handlers hacen su I/O
	// (Dexie, anuncios, sonido, háptica) y esta decide la fase siguiente.
	function transicionar(evento: Evento): void {
		const contexto: Contexto = { origenDolor };
		const resultado = siguienteSubvista(subvista, evento, contexto);
		if (resultado.tipo === 'ir-a') {
			const tras = piloto.transicionar(subvista, evento, resultado, origenDolor, esSalidaDelFlujoDolor(evento));
			subvista = tras.subvista;
			origenDolor = tras.origenDolor;
		}
	}

	function esSalidaDelFlujoDolor(evento: Evento): boolean {
		// omitirPatron sale del flujo solo si no hay sustituto; si lo
		// hay, ya lo absorbió confirmarZonas.
		return (
			evento.tipo === 'cancelarDolorZonas' ||
			(evento.tipo === 'confirmarZonas' && evento.volverAlDescanso === true) ||
			evento.tipo === 'continuarSustituto' ||
			evento.tipo === 'interrumpirPorDolor' ||
			(evento.tipo === 'omitirPatron' && sustitutoPropuesto === null)
		);
	}

	// Nombre del ejercicio con respaldo al id crudo cuando el catálogo
	// aún no cargó.
	function nombreEjercicio(id: string): string {
		return obtenerEjercicio(id)?.nombre ?? id;
	}

	// Salida SEGURA: la sesión se persiste paso a paso, así que salir no
	// la pierde; al reentrar se restaura y sigue en la serie en curso.
	function volverAlInicio() {
		goto(resolve('/'));
	}

	// En CIERRE el store queda null a propósito para no generar sesión nueva.
	$effect(() => {
		if (subvista === 'CIERRE') return;
		if (!respaldoResuelto) return;
		if (obtenerSesion() !== null) return;
		if (errorGeneracion !== null) return;
		if (perfil === undefined || estados === undefined || historial === undefined || ultimaSesion === undefined) return;
		if (perfil === null) {
			errorGeneracion = M.sesion.errorSinPerfil;
			return;
		}

		const catalogo = [...obtenerCatalogo()];
		const vista = obtenerVistaPrevia(
			perfil, estados, historial, ultimaSesion ?? null, catalogo, Date.now(),
		);

		if (vista.plan.length === 0) {
			errorGeneracion = M.sesion.errorPlanVacio;
			// Estado que bloquea la pantalla: el usuario debe conocerlo
			// de inmediato (convenciones-ui.md, anuncios por región viva).
			anunciarAssertive(M.sesion.errorPlanVacio);
			return;
		}

		comenzar(vista.plan, vista.tipo, Date.now(), vista.decisiones);
		limpiarAvisoSesion();
		vibrar('inicio');
		if (vista.patrones_sin_pool.length > 0) {
			avisarSesion(M.sesion.anuncioPatronesSinPool, { demora: 1500 });
		} else if (esSesionDeChequeo(historial, Date.now())) {
			avisarSesion(M.sesion.avisoChequeo, { demora: 1500 });
		}
	});

	$effect(() => {
		if (errorCerrar !== null && refTitulo) enfocarPrincipal(refTitulo);
	});

	// Foco a la acción principal; el título lleva la ref literal.
	let accionFocoAnterior: AccionFoco | null = null;
	$effect(() => {
		void sesion?.plan[sesion.indice_ejercicio]?.ejercicio_id;
		const reenfocar = accionFoco !== accionFocoAnterior || document.activeElement === null || document.activeElement === document.body;
		accionFocoAnterior = accionFoco;
		if (accionFoco === 'titulo' && subvista === 'EJERCICIO') enfocarPrincipal(refFase);
		else if ((accionFoco === 'titulo' || accionFoco === 'corregir') && subvista === 'DESCANSO') enfocarPrincipal(refFase);
		else if (subvista === 'DOLOR_ZONAS') enfocarPrincipal(refFase);
		else if (accionFoco === 'pausar' && reenfocar) document.getElementById('piloto-pausa')?.focus();
		else if (accionFoco === 'serie' && reenfocar) document.getElementById('sesion-finalizar-serie')?.focus();
	});

	// Cerrar un diálogo devuelve el foco a Reanudar si la cuenta quedó en pausa.
	let confirmandoAnterior = false;
	$effect(() => {
		if (confirmandoAnterior && !confirmandoTerminar) {
			piloto.reanudarPorVentana();
			piloto.devolverFocoReanudar();
		}
		confirmandoAnterior = confirmandoTerminar;
	});

	let dolorAnterior = false;
	$effect(() => {
		const enDolor = subvista === 'DOLOR_ZONAS' || subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL';
		if (dolorAnterior && !enDolor) piloto.devolverFocoReanudar();
		dolorAnterior = enDolor;
	});

	// Al montar se descarta el aviso pendiente de la visita anterior.
	limpiarAvisoSesion();

	// El gesto atrás del sistema debe retroceder dentro de la sesión en
	// las fases que tienen paso anterior; las demás fases lo dejan pasar
	// y el layout navega. Patrón de Modal: listener en window dentro
	// de un $effect con cleanup.
	$effect(() => {
		const handler = (e: Event) => {
			const ev = e as CustomEvent & { defaultPrevented: boolean };
			if (subvista === 'DOLOR_ZONAS' && origenDolor !== null) {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarDolorZonas' });
			} else if (subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL') {
				ev.preventDefault();
				transicionar({ tipo: 'revisarZonas' });
			} else if (subvista === 'POST_SERIE') {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarPostSerie' });
			} else if (subvista === 'DESCANSO' && modoAjusteDescanso) {
				ev.preventDefault();
				modoAjusteDescanso = false;
			}
			// EJERCICIO, CIERRE y el descanso sin corrección no cancelan:
			// el layout navega con el mismo manejador del botón de arriba.
		};
		window.addEventListener('volveratras', handler);
		return () => window.removeEventListener('volveratras', handler);
	});

	// Una sesión que venía del respaldo aparece cuando se resuelve la lectura.
	let sesion = $derived.by(() => {
		void respaldoResuelto;
		return obtenerSesion();
	});

	// El índice ya avanza al registrar la última serie: el descanso entre
	// ejercicios corre con el índice en el que viene y la serie recién hecha
	// pertenece al anterior.
	function esDescansoEntreEjercicios(s: SesionEnCurso): boolean {
		const ultimo = ejercicioDeUltimaSerie(s);
		return ultimo !== null && ultimo.ejercicio_id !== s.plan[s.indice_ejercicio]?.ejercicio_id;
	}

	let accionFoco = $derived(accionDePantalla(sesion, subvista, piloto.modo(), modoAjusteDescanso));
	// En manual el foco sigue en el título o en el botón de la serie, pero
	// un ejercicio por tiempo en marcha necesita Pausar y su cuenta.
	let mostrarControlPiloto = $derived(
		accionFoco === 'pausar' || (accionFoco === 'corregir' && piloto.modo() === 'automatico') || (piloto.modo() === 'manual' && subvista === 'EJERCICIO' && !modoAjusteDescanso && piloto.obtenerEstado() !== null),
	);

	// El h1 dice dónde estás: el nombre del ejercicio, Descanso,
	// Reportar dolor o Corregir cantidad. Las demás fases conservan el
	// título genérico con su h2 propio.
	let tituloFase = $derived.by(() => {
		const s = sesion;
		if (s === null) return M.sesion.titulo;
		if (subvista === 'EJERCICIO') {
			const slot = s.plan[s.indice_ejercicio];
			if (!slot) return M.sesion.titulo;
			return nombreEjercicio(slot.ejercicio_id);
		}
		if (subvista === 'DESCANSO') {
			return modoAjusteDescanso ? M.sesion.corregirTitulo : M.sesion.descansoTitulo;
		}
		if (subvista === 'DOLOR_ZONAS') return M.sesion.botonReportarDolor;
		return M.sesion.titulo;
	});

	// La pregunta de esfuerzo sale solo en la última serie del chequeo.
	let esChequeo = $derived(
		sesion !== null && historial !== undefined && esSesionDeChequeo(historial, sesion.fecha_inicio),
	);
	let mostrarPreguntaEsfuerzo = $derived.by(() => {
		const s = sesion;
		if (!s || !esChequeo) return false;
		const slot = s.plan[s.indice_ejercicio];
		return slot !== undefined && s.indice_serie + 1 >= slot.series;
	});

	function eventoDeCierre(s: SesionEnCurso, slot: EjercicioPlanificado, serieCompletada: number) {
		return armarEventoCerrarSerie(s, serieCompletada, slot.series, esChequeo);
	}

	function manejarSerieTerminada() {
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		repsReales = piloto.finalizarSerie() ?? slot.reps_objetivo;
		if (mostrarPreguntaEsfuerzo) transicionar(eventoDeCierre(s, slot, s.indice_serie + 1));
		else cerrarSerieYTransicionar(repsReales, null, slot, s, false);
	}

	// Isométricos: parar el cronómetro ES terminar la serie; los segundos
	// quedan registrados como la cantidad de la serie.
	function manejarCronometroParado(segundos: number) {
		repsReales = segundos;
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		if (mostrarPreguntaEsfuerzo) transicionar(eventoDeCierre(s, slot, s.indice_serie + 1));
		else cerrarSerieYTransicionar(segundos, null, slot, s, false);
	}

	// Los dos caminos que cierran un ejercicio, el de la serie y el de la
	// pregunta de esfuerzo, comparten el registro, la decisión de fase y los
	// efectos del destino. La máquina solo decide la fase.
	function cerrarSerieYTransicionar(
		reps: number,
		esfuerzo: number | null,
		slot: EjercicioPlanificado,
		previa: SesionEnCurso,
		desdePostSerie: boolean,
	): void {
		const serieCompletada = previa.indice_serie + 1;
		completarSerie(reps, esfuerzo, Date.now());
		const s = obtenerSesion();
		if (!s) return;
		const evento = eventoDeCierre(s, slot, serieCompletada);
		if (desdePostSerie) {
			transicionar({
				tipo: 'continuarPostSerie',
				esFinDeSesion: evento.esFinDeSesion,
				descanso: evento.descanso,
			});
		} else {
			transicionar(evento);
		}

		if (subvista === 'CIERRE') {
			if (!desdePostSerie) cierreAutomaticoNatural = piloto.modo() === 'automatico';
			void manejarCerrar();
		} else if (subvista === 'DESCANSO') {
			const ultimo = ejercicioDeUltimaSerie(s);
			const medida = obtenerEjercicio(ultimo?.ejercicio_id ?? '')?.medido_en ?? 'repeticiones';
			piloto.avisarDescanso(serieCompletada, slot.series, duracionDescansoPendiente(s),
				{ cantidad: reps, indicada: slot.reps_objetivo, unidad: medida },
				esDescansoEntreEjercicios(s));
		} else {
			piloto.avisarCambioDeEjercicio();
		}
	}

	function manejarContinuarPostSerie() {
		const previa = sesion;
		if (!previa) return;
		const slot = previa.plan[previa.indice_ejercicio];
		if (!slot) return;
		if (mostrarPreguntaEsfuerzo && rirSeleccionado === null) {
			errorEsfuerzo = M.sesion.errorPostSerieSinEsfuerzo;
			anunciarAssertive(M.sesion.errorPostSerieSinEsfuerzo);
			(document.querySelector('#grupo-esfuerzo input') as HTMLElement | null)?.focus();
			return;
		}
		const esfuerzo = mostrarPreguntaEsfuerzo ? Number(rirSeleccionado) : null;
		cerrarSerieYTransicionar(repsReales, esfuerzo, slot, previa, true);
	}

	// El Temporizador pasa su restante al terminar; Omitir lo llama sin argumento.
	function manejarFinDescanso(restantes?: number): void {
		const omitido = restantes === undefined;
		const entre = sesion !== null && esDescansoEntreEjercicios(sesion);
		piloto.registrarFinDescanso(omitido, entre, restantes);
		piloto.avisarFinDescanso(omitido, piloto.modo(), entre);
		transicionar({ tipo: 'finDescanso' });
	}

	function abrirReporteDolor() {
		zonasDolor = [];
		errorDolor = null;
		zonasYaBloqueadas = [];
		transicionar({
			tipo: 'abrirDolor',
			desde: subvista === 'DESCANSO' ? 'DESCANSO' : 'EJERCICIO',
		});
	}

	// Validación al pulsar, no al deshabilitar: el botón queda pulsable
	// aunque no haya zonas marcadas.
	function zonasSinMarcar(): boolean {
		if (zonasDolor.length > 0) return false;
		errorDolor = M.sesion.errorSinZonasDolor;
		anunciarAssertive(errorDolor);
		(document.querySelector('#grupo-zonas-dolor input') as HTMLElement | null)?.focus();
		return true;
	}

	// Desde el descanso el reporte habla del ejercicio que terminó y vuelve
	// al descanso si lo que viene no involucra las zonas marcadas.
	function destinoDelReporte(s: SesionEnCurso, slot: EjercicioPlanificado, ejercicio: Ejercicio) {
		const desdeDescanso = origenDolor === 'DESCANSO' && esDescansoEntreEjercicios(s);
		const idTerminado = desdeDescanso
			? ejercicioDeUltimaSerie(s)?.ejercicio_id ?? slot.ejercicio_id
			: slot.ejercicio_id;
		const zonasDelSiguiente = ejercicio.zonas_involucradas;
		const vuelveAlDescanso =
			desdeDescanso && !zonasDolor.some((z) => zonasDelSiguiente.includes(z));
		return { desdeDescanso, idTerminado, vuelveAlDescanso };
	}

	function anunciarRegistroDeDolor(resultado: ResultadoReporte, vuelveAlDescanso: boolean): void {
		if (!vuelveAlDescanso && resultado !== 'igual') {
			anunciarAssertive(M.sesion.anuncioEnPausaPorDolor);
		}
		if (resultado === 'nuevo' || (vuelveAlDescanso && resultado !== 'igual')) {
			sonar('dolor-registrado');
		}
		if (resultado !== 'igual') zonasYaBloqueadas = [...zonasDolor];
	}

	async function manejarConfirmarZonas(): Promise<void> {
		const s = sesion;
		if (!s || !perfil) return;
		if (zonasSinMarcar()) return;
		const slot = s.plan[s.indice_ejercicio];
		if (!slot) return;
		const ejercicioActual = obtenerEjercicio(slot.ejercicio_id);
		if (!ejercicioActual) return;
		const { desdeDescanso, idTerminado, vuelveAlDescanso } =
			destinoDelReporte(s, slot, ejercicioActual);
		reportandoDolor = true;
		errorDolor = null;
		try {
			const resultado = await registrarReporte(
				idTerminado, [...zonasDolor], [...zonasYaBloqueadas], Date.now(), desdeDescanso,
			);
			anunciarRegistroDeDolor(resultado, vuelveAlDescanso);
			if (vuelveAlDescanso) {
				sustitutoPropuesto = null;
				estadosParaSustituir = null;
				transicionar({ tipo: 'confirmarZonas', haySustituto: false, volverAlDescanso: true });
				avisarSesion(M.sesion.dolorRegistradoSigueDescanso, { demora: 1000, turno: 'espera' });
			} else {
				const { sustituto, estados } = await buscarSustitutoDelReporte(
					ejercicioActual, [...zonasDolor], [...obtenerCatalogo()], perfil, s.plan,
				);
				estadosParaSustituir = estados;
				if (sustituto !== null) sustitutoPropuesto = sustituto;
				transicionar({ tipo: 'confirmarZonas', haySustituto: sustituto !== null });
			}
		} catch (e) {
			const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
			errorDolor = textoDeError(e, code);
			anunciarError(code);
		} finally {
			reportandoDolor = false;
		}
	}

	function manejarContinuarSustituto() {
		if (!sustitutoPropuesto || !estadosParaSustituir || !perfil) return;
		sustituir(sustitutoPropuesto, estadosParaSustituir, perfil.objetivo, Date.now());
		sustitutoPropuesto = null;
		piloto.avisarSustitutoOmitido();
		transicionar({ tipo: 'continuarSustituto' });
	}

	function manejarOmitirPatron() {
		omitirEjercicio(Date.now());
		const despues = obtenerSesion();
		const esFinDeSesion = despues !== null && despues.indice_ejercicio >= despues.plan.length;
		transicionar({ tipo: 'omitirPatron', esFinDeSesion });
		if (!esFinDeSesion) piloto.avisarSustitutoOmitido();
		if (esFinDeSesion) {
			void manejarCerrar();
		}
	}

	function manejarCancelarPorDolor() {
		sonar('navegacion-atras');
		cancelar(Date.now());
		transicionar({ tipo: 'interrumpirPorDolor' });
		void manejarCerrar();
	}

	// Terminar la sesión antes de su final. Tocar el botón no termina
	// nada: abre el diálogo de confirmación (patrón de biblioteca/[id];
	// en línea desorientaba con TalkBack). El Modal lleva el foco a su
	// título al abrir y lo devuelve al cerrar.
	let confirmandoTerminar = $state(false);

	// En el descanso no hay piloto: la ventana detiene la cuenta con el
	// mismo flag que usa el reporte, sin anunciar y sin cambiar la pausa.
	function pedirTerminarDesdeDescanso(): void {
		piloto.pausarPorVentana();
		confirmandoTerminar = true;
	}

	// Misma fuente que el resumen de cierre: los ejecutados, que al
	// cerrar se vuelcan al historial.
	function seriesCompletadas(s: SesionEnCurso): number {
		return s.ejecutados.reduce((acc, e) => acc + e.series_completadas, 0);
	}

	let tieneSeriesParaTerminar = $derived(sesion !== null && seriesCompletadas(sesion) > 0);

	async function manejarConfirmarTerminar(): Promise<void> {
		const actual = obtenerSesion();
		if (actual === null) return;
		if (seriesCompletadas(actual) > 0) {
			confirmandoTerminar = false;
			transicionar({ tipo: 'salir' });
			await manejarCerrar();
		} else {
			descartar();
			confirmandoTerminar = false;
			anunciarPolite(M.sesion.anuncioSesionDescartada);
			goto(resolve('/'));
		}
	}

	async function manejarCerrar(): Promise<void> {
		limpiarAvisoSesion();
		const anunciarResultado = cierreAutomaticoNatural; cierreAutomaticoNatural = false;
		cerrando = true;
		errorCerrar = null;
		try {
			vibrar('fin');
			const antesDeCerrar = obtenerSesion();
			if (antesDeCerrar) recorridoCierre = recorrido(antesDeCerrar, false);
			const resultado = await cerrar(Date.now());
			completada = resultado;
			let sonido: SonidoDeCierre = resultado.cancelada_por_dolor ? null : 'sesion-completada'; let sugerencias: SugerenciaProgresion[] = [];
			try {
				// Datos frescos post-cierre: no depender del refresco del
				// liveQuery, que podría llegar tarde y dejar la racha desfasada.
				const [perfilFresco, estadosFrescos, historialFresco] = await Promise.all([
					obtenerPerfil(), obtenerEstadosTodos(), obtenerHistorial(),
				]);
				const datos = calcularDatosDeCierre({ perfil: perfilFresco ?? null, estados: estadosFrescos,
					historial: historialFresco, resultado, catalogo: [...obtenerCatalogo()],
					reglaProgresion: rules.progresion['RULE-PROG-SESIONES-CONSEC'], ahora: Date.now() });
				({ racha: rachaCierre, progreso: progresoCierre, vistaPrevia: vistaPreviaCierre } = datos);
				sonido = datos.sonido; sugerencias = datos.sugerencias;
			} catch (e) {
				guardarError(e);
			}
			sugerenciasProgresion = sugerencias; sonidoCierre = sonido;
			if (anunciarResultado && piloto.modo() === 'automatico') {
				const hechas = resultado.ejercicios.reduce((n, e) => n + e.series_completadas, 0);
				const total = resultado.ejercicios.reduce((n, e) => n + e.series_planificadas, 0);
				avisarSesion(M.sesion.sesionCompletada(hechas, total, formatearDuracionSesion(resultado.duracion_minutos)), { turno: 'espera' });
			}
		} catch (e) {
			const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
			errorCerrar = textoDeError(e, code);
			anunciarError(code);
		} finally {
			cerrando = false;
		}
	}

	// Reseteo a reps_objetivo solo en EJERCICIO. En POST_SERIE se consume el
	// valor actual, en DESCANSO se prellena con el último ejecutado.
	$effect(() => {
		if (subvista !== 'EJERCICIO') return;
		const s = sesion;
		if (!s) return;
		const slot = s.plan[s.indice_ejercicio];
		if (slot) {
			repsReales = slot.reps_objetivo;
		}
	});

	$effect(() => {
		if (subvista === 'POST_SERIE') {
			rirSeleccionado = null;
			ajustando = false;
			// La fase se puede abandonar con Atrás y volver a entrar: se
			// limpia para no arrastrar un error viejo.
			errorEsfuerzo = null;
		}
	});

	$effect(() => {
		if (rirSeleccionado !== null) errorEsfuerzo = null;
	});

	$effect(() => {
		if (errorDolor !== null && zonasDolor.length > 0) errorDolor = null;
	});

	$effect(() => {
		if (subvista === 'DESCANSO') {
			const s = sesion;
			if (s) {
				const slot = ejercicioDeUltimaSerie(s);
				const ejec = slot === null
					? undefined
					: s.ejecutados.find((e) => e.ejercicio_id === slot.ejercicio_id);
				const ultimo = ejec?.reps_reales[ejec.reps_reales.length - 1];
				if (ultimo !== undefined) repsReales = ultimo;
			}
		}
	});
</script>

<svelte:head>
	<title>{M.sesion.titulo}</title>
</svelte:head>

<!-- Cabecera durante toda la sesión activa menos en CIERRE. En CIERRE
     la acción inferior pasa a "Continuar": nunca dos controles al mismo
     destino, y el h1 queda fuera de la barra sin botón de salida. -->
{#if subvista !== 'CIERRE'}
	<Cabecera onclick={volverAlInicio} etiqueta={M.sesion.botonVolverInicio}>
		<h1 tabindex="-1" bind:this={refFase}>{tituloFase}</h1>
	</Cabecera>
{:else if cerrando || errorCerrar !== null}
	<h1 tabindex="-1" bind:this={refTitulo}>{M.sesion.titulo}</h1>
{/if}

{#if mostrarControlPiloto}<ControlPiloto enPausa={piloto.enPausa()} />{/if}
{#if errorGeneracion !== null}
	<p>{errorGeneracion}</p>
	{#if errorGeneracion === M.sesion.errorPlanVacio}
		<!-- La salida superior (BotonVolver) es la única "Volver al
		     inicio"; la primaria atiende la causa del plan vacío. -->
		<Boton variante="primario" onclick={() => goto(resolve('/config/dolor'))}>{M.sesion.botonRevisarZonas}</Boton>
	{:else}
		<Boton variante="primario" onclick={() => goto(resolve('/'))}>{M.sesion.botonVolverInicio}</Boton>
	{/if}
{:else if subvista === 'CIERRE'}
	<CierreSesion
		cerrando={cerrando}
		errorCerrar={errorCerrar}
		completada={completada}
		rachaCierre={rachaCierre}
		progresoCierre={progresoCierre}
		vistaPreviaCierre={vistaPreviaCierre}
		recorrido={recorridoCierre}
		sugerencias={sugerenciasProgresion}
		objetivo={perfil?.objetivo}
		sonido={sonidoCierre}
		onReintentar={manejarCerrar}
	/>
{:else if sesion === null}
	<p>{M.sesion.cargando}</p>
{:else if subvista === 'EJERCICIO'}
	<EjercicioSesion
		sesion={sesion}
		onReportarDolor={abrirReporteDolor}
		onTerminarSesion={() => confirmandoTerminar = true}
		onSerieTerminada={manejarSerieTerminada}
		onCronometroParado={manejarCronometroParado}
	/>
{:else if subvista === 'POST_SERIE'}
	<PostSerieSesion
		sesion={sesion}
		bind:repsReales
		bind:ajustando
		bind:rirSeleccionado
		mostrarPreguntaEsfuerzo={mostrarPreguntaEsfuerzo}
		errorEsfuerzo={errorEsfuerzo}
		onVolverAlEjercicio={() => transicionar({ tipo: 'cancelarPostSerie' })}
		onContinuar={manejarContinuarPostSerie}
	/>
{:else if subvista === 'DESCANSO'}
	<DescansoSesion
		sesion={sesion}
		bind:modoAjusteDescanso
		bind:repsReales
		onFinDescanso={manejarFinDescanso}
		onAbrirReporteDolor={abrirReporteDolor}
		onTerminarSesion={pedirTerminarDesdeDescanso}
	/>
{:else if subvista === 'DOLOR_ZONAS' || subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL'}
	<DolorSesion
		subvista={subvista}
		sesion={sesion}
		bind:zonasDolor
		sustitutoPropuesto={sustitutoPropuesto}
		errorDolor={errorDolor}
		reportandoDolor={reportandoDolor}
		onConfirmarZonas={manejarConfirmarZonas}
		onCancelarDolor={() => transicionar({ tipo: 'cancelarDolorZonas' })}
		onContinuarSustituto={manejarContinuarSustituto}
		onRevisarZonas={() => transicionar({ tipo: 'revisarZonas' })}
		onOmitirPatron={manejarOmitirPatron}
		onInterrumpirSesion={manejarCancelarPorDolor}
	/>
{/if}

<MusicaSesion />

<!-- Confirmación de terminar la sesión: diálogo modal, no controles en
     línea (en línea desorientaba con TalkBack). El Modal lleva el foco a
     su título al abrir y lo devuelve al cerrar. -->
{#if confirmandoTerminar}
	<Modal abierto={true} titulo={M.sesion.tituloTerminarSesion} alCerrar={() => confirmandoTerminar = false}>
		<p>{tieneSeriesParaTerminar ? M.sesion.textoTerminarConSeries : M.sesion.textoTerminarSinSeries}</p>
		{#snippet acciones()}
			<Boton onclick={manejarConfirmarTerminar}>{M.sesion.botonConfirmarTerminar}</Boton>
			<Boton variante="secundario" onclick={() => confirmandoTerminar = false}>{M.sesion.botonSeguirEntrenando}</Boton>
		{/snippet}
	</Modal>
{/if}
