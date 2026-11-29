/** Qué página de un listado se pide al backend. */
export interface ConsultaListado {
  pagina: number;
  porPagina: number;
  /** Texto libre: el backend busca cada palabra sin distinguir mayúsculas ni tildes. */
  busqueda?: string;
}

/** Datos de la página que devolvió el backend. */
export interface Paginacion {
  pagina: number;
  porPagina: number;
  total: number;
  totalPaginas: number;
}

/** Respuesta de un listado: los registros de la página y, si se pidió paginado, el total. */
export interface Listado<T> {
  data: T[];
  paginacion?: Paginacion;
}
