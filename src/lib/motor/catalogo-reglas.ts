// Catálogo único de reglas. El JSON es la fuente del texto que explica
// cada decisión; los id se verifican contra REGLAS en su prueba.

import reglasRaw from '$lib/../../static/data/reglas.json' with { type: 'json' };
import type { IdRegla } from './schema.js';

export interface ReglaDelCatalogo {
	id: IdRegla;
	grupo: string;
	si: string;
	entonces: string;
	parametros: string[];
}

const catalogoReglas: ReglaDelCatalogo[] = reglasRaw as ReglaDelCatalogo[];

export { catalogoReglas };
