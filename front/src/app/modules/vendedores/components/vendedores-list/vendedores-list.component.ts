import { Component, inject } from '@angular/core';
import { VendedoresService } from '../../vendedor.service';
import { Vendedor } from '../../../../shared/models/vendedor.model';
import { ListadoBase } from '../../../../shared/ui/listado-base';
import { ConsultaListado } from '../../../../shared/models/listado.model';

@Component({
  selector: 'app-vendedores-list',
  templateUrl: './vendedores-list.component.html',
  standalone: false,
})
export class VendedoresListComponent extends ListadoBase<Vendedor> {
  private readonly servicio = inject(VendedoresService);
  protected readonly recurso = 'vendedores';

  protected cargar$(consulta: ConsultaListado) { return this.servicio.listar(consulta); }
  protected eliminar$(id: string) { return this.servicio.deleteVendedor(id); }
  protected descripcion(p: Vendedor) { return `a ${p.nombre} ${p.apellido}`; }
}
