import { Component, inject } from '@angular/core';
import { ProductosService } from '../../producto.service';
import { Producto } from '../../../../shared/models/producto.model';
import { ListadoBase } from '../../../../shared/ui/listado-base';
import { urlImagen } from '../../../../shared/utils/imagen';
import { ConsultaListado } from '../../../../shared/models/listado.model';

@Component({
  selector: 'app-productos-list',
  templateUrl: './productos-list.component.html',
  standalone: false,
})
export class ProductosListComponent extends ListadoBase<Producto> {
  private readonly servicio = inject(ProductosService);
  protected readonly recurso = 'productos';
  readonly urlImagen = urlImagen;

  protected cargar$(consulta: ConsultaListado) { return this.servicio.listar(consulta); }
  protected eliminar$(id: string) { return this.servicio.deleteProducto(id); }
  protected descripcion(p: Producto) { return `el producto ${p.nombre}`; }
}
