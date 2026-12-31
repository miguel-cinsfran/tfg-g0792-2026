<script lang="ts">
	import {
		leerAspecto,
		guardarAspecto,
		aplicarPreferenciaAspecto,
		type PreferenciaAspecto
	} from '$lib/aspecto/aspecto';
	import { M } from '$lib/mensajes/ui';
	import ElegirAlInstante from '$lib/components/ElegirAlInstante.svelte';

	const OPCIONES: PreferenciaAspecto[] = ['sistema', 'claro', 'oscuro', 'contraste'];
	const idTitulo = 'titulo-aspecto';

	// Etiquetas y descripciones citadas aquí: la guarda de huérfanos exige
	// que cada clave de M aparezca en una pantalla o un componente.
	const ETIQUETAS: Record<PreferenciaAspecto, string> = {
		sistema: M.configuracion.aspecto.sistemaEtiqueta,
		claro: M.configuracion.aspecto.claroEtiqueta,
		oscuro: M.configuracion.aspecto.oscuroEtiqueta,
		contraste: M.configuracion.aspecto.contrasteEtiqueta
	};

	const DESCRIPCIONES: Record<PreferenciaAspecto, string> = {
		sistema: M.configuracion.aspecto.sistemaDescripcion,
		claro: M.configuracion.aspecto.claroDescripcion,
		oscuro: M.configuracion.aspecto.oscuroDescripcion,
		contraste: M.configuracion.aspecto.contrasteDescripcion
	};
</script>

<ElegirAlInstante
	titulo={M.configuracion.aspecto.titulo}
	volverA="/config/pantalla"
	{idTitulo}
	nombre="aspecto"
	opciones={OPCIONES.map((opcion) => ({
		valor: opcion,
		etiqueta: ETIQUETAS[opcion],
		descripcion: DESCRIPCIONES[opcion]
	}))}
	leer={leerAspecto}
	guardar={(elegido) => {
		guardarAspecto(elegido);
		void aplicarPreferenciaAspecto();
	}}
	aviso={(etiqueta) => M.configuracion.aspecto.avisoAplicado(etiqueta)}
/>
