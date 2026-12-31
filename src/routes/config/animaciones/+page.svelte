<script lang="ts">
	import {
		leerAnimaciones,
		guardarAnimaciones,
		aplicarMovimiento,
		sistemaReduceMovimiento,
		type PreferenciaAnimaciones
	} from '$lib/aspecto/movimiento';
	import { M } from '$lib/mensajes/ui';
	import ElegirAlInstante from '$lib/components/ElegirAlInstante.svelte';

	const OPCIONES: PreferenciaAnimaciones[] = ['sistema', 'activadas', 'desactivadas'];
	const idTitulo = 'titulo-animaciones';

	// Etiquetas y descripciones citadas aquí: la guarda de huérfanos exige
	// que cada clave de M aparezca en una pantalla o un componente.
	const ETIQUETAS: Record<PreferenciaAnimaciones, string> = {
		sistema: M.configuracion.animaciones.sistemaEtiqueta,
		activadas: M.configuracion.animaciones.activadasEtiqueta,
		desactivadas: M.configuracion.animaciones.desactivadasEtiqueta
	};

	const DESCRIPCIONES: Record<PreferenciaAnimaciones, string> = {
		sistema: M.configuracion.animaciones.sistemaDescripcion(sistemaReduceMovimiento()),
		activadas: M.configuracion.animaciones.activadasDescripcion,
		desactivadas: M.configuracion.animaciones.desactivadasDescripcion
	};
</script>

<ElegirAlInstante
	titulo={M.configuracion.animaciones.titulo}
	volverA="/config/pantalla"
	{idTitulo}
	nombre="animaciones"
	opciones={OPCIONES.map((opcion) => ({
		valor: opcion,
		etiqueta: ETIQUETAS[opcion],
		descripcion: DESCRIPCIONES[opcion]
	}))}
	leer={leerAnimaciones}
	guardar={(elegido) => {
		guardarAnimaciones(elegido);
		aplicarMovimiento();
	}}
	aviso={(etiqueta) => M.configuracion.animaciones.avisoAplicado(etiqueta)}
/>
