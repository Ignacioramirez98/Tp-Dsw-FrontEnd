import { HttpParams } from '@angular/common/http';
import { ConsultaListado } from '../models/listado.model';

/** Arma los parámetros de la URL salteando los vacíos (así no se manda `?estado=`). */
export function parametros(valores: Record<string, string | number | null | undefined>): HttpParams {
  let params = new HttpParams();
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor !== undefined && valor !== null && valor !== '') params = params.set(clave, String(valor));
  }
  return params;
}

/** Parámetros de un listado paginado más sus filtros propios (estado, fechas, localidad...). */
export function parametrosDeListado(consulta: ConsultaListado, filtros: object = {}): HttpParams {
  return parametros({
    ...(filtros as Record<string, string | undefined>),
    pagina: consulta.pagina,
    porPagina: consulta.porPagina,
    busqueda: consulta.busqueda?.trim(),
  });
}
