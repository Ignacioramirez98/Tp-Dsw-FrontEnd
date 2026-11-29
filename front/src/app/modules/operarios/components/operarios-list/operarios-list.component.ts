import { Component, inject } from '@angular/core';
import { OperariosService } from '../../operario.service';
import { Operario } from '../../../../shared/models/operario.model';
import { ListadoBase } from '../../../../shared/ui/listado-base';
import { ConsultaListado } from '../../../../shared/models/listado.model';

@Component({
  selector: 'app-operarios-list',
  templateUrl: './operarios-list.component.html',
  standalone: false,
})
export class OperariosListComponent extends ListadoBase<Operario> {
  private readonly servicio = inject(OperariosService);
  protected readonly recurso = 'operarios';

  protected cargar$(consulta: ConsultaListado) { return this.servicio.listar(consulta); }
  protected eliminar$(id: string) { return this.servicio.deleteOperario(id); }
  protected descripcion(p: Operario) { return `a ${p.nombre} ${p.apellido}`; }
}
