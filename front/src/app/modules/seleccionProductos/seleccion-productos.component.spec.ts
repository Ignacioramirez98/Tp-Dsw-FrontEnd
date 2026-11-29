import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CommonModule, registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SeleccionProductosComponent } from './seleccion-productos.component';
import { ProductosService } from '../productos/producto.service';
import { NotificacionService } from '../../shared/ui/notificacion.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { PaginadorComponent } from '../../shared/ui/paginador.component';
import { Producto } from '../../shared/models/producto.model';
import { MENSAJE_SIN_CONEXION } from '../../shared/utils/errores';
import { ConsultaListado } from '../../shared/models/listado.model';
import { CarritoService } from '../../shared/services/carrito.service';

registerLocaleData(localeEsAr, 'es-AR');

describe('SeleccionProductosComponent (catálogo reactivo)', () => {
  const producto = (id: string, nombre: string, descripcion = '') => new Producto(id, nombre, descripcion, 0, 1000, 5);
  const equipos = (cantidad: number) =>
    Array.from({ length: cantidad }, (_, i) => producto(`e${i + 1}`, `Equipo ${String(i + 1).padStart(2, '0')}`));

  let listar: jasmine.Spy;

  /** Backend de mentira: busca (sin tildes ni mayúsculas, palabra por palabra) y pagina como la API real. */
  function backend(catalogo: Producto[]) {
    const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return (consulta: ConsultaListado) => {
      const palabras = normalizar(consulta.busqueda ?? '').split(/\s+/).filter(Boolean);
      const coinciden = catalogo
        .filter((p) => palabras.every((w) => normalizar(`${p.nombre} ${p.descripcion}`).includes(w)))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      const desde = (consulta.pagina - 1) * consulta.porPagina;
      return of({
        data: coinciden.slice(desde, desde + consulta.porPagina),
        paginacion: {
          pagina: consulta.pagina, porPagina: consulta.porPagina, total: coinciden.length,
          totalPaginas: Math.max(1, Math.ceil(coinciden.length / consulta.porPagina)),
        },
      });
    };
  }

  function montar(catalogo: Producto[]) {
    localStorage.clear();
    listar = jasmine.createSpy('listar').and.callFake(backend(catalogo));
    TestBed.configureTestingModule({
      declarations: [SeleccionProductosComponent],
      imports: [CommonModule, PageHeaderComponent, PaginadorComponent, RouterLink],
      providers: [
        provideRouter([]),
        { provide: ProductosService, useValue: { listar } },
        { provide: NotificacionService, useValue: { info: jasmine.createSpy('info') } },
      ],
    });
    const fixture = TestBed.createComponent(SeleccionProductosComponent);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, html: fixture.nativeElement as HTMLElement };
  }

  const escribir = (fixture: ReturnType<typeof montar>['fixture'], html: HTMLElement, texto: string) => {
    const buscador = html.querySelector('#buscar-producto') as HTMLInputElement;
    buscador.value = texto;
    buscador.dispatchEvent(new Event('input'));
    tick(300); // el catálogo espera a que el usuario deje de escribir
    fixture.detectChanges();
  };
  const nombres = (html: HTMLElement) => Array.from(html.querySelectorAll('.tarjeta-producto h2')).map((h) => h.textContent?.trim());

  afterAll(() => localStorage.clear());

  it('pide al backend solo la primera página (12 productos) y la muestra', () => {
    const { html } = montar([producto('2', 'Sembradora'), producto('1', 'Cosechadora')]);

    expect(listar).toHaveBeenCalledWith({ pagina: 1, porPagina: 12, busqueda: undefined });
    expect(nombres(html)).toEqual(['Cosechadora', 'Sembradora']);
  });

  it('al escribir en el buscador le pide al backend que busque, cuando el usuario deja de tipear', fakeAsync(() => {
    const { fixture, html } = montar([
      producto('1', 'Tractor', 'John Deere'),
      producto('2', 'Sembradora', 'Siembra neumática de precisión'),
    ]);

    escribir(fixture, html, 'NEUMATICA');

    expect(listar).toHaveBeenCalledWith({ pagina: 1, porPagina: 12, busqueda: 'NEUMATICA' });
    expect(nombres(html)).toEqual(['Sembradora']);
  }));

  it('si nada coincide, lo dice; al borrar la búsqueda vuelven todos', fakeAsync(() => {
    const { fixture, html } = montar([producto('1', 'Tractor')]);

    escribir(fixture, html, 'zzz');
    expect(html.textContent).toContain('Ningún producto coincide con la búsqueda.');

    escribir(fixture, html, '');
    expect(nombres(html)).toEqual(['Tractor']);
  }));

  it('cambia de página pidiéndola al backend, y el paginador sigue la página actual', () => {
    const { fixture, componente, html } = montar(equipos(14));

    expect(nombres(html).length).toBe(12);
    expect(html.querySelector('app-paginador')?.textContent).toContain('Página 1 de 2');

    componente.irA(2);
    fixture.detectChanges();

    expect(listar).toHaveBeenCalledWith({ pagina: 2, porPagina: 12, busqueda: undefined });
    expect(nombres(html)).toEqual(['Equipo 13', 'Equipo 14']);
    expect(html.querySelector('app-paginador')?.textContent).toContain('Página 2 de 2');
  });

  it('al buscar vuelve a la página 1 y el paginador coincide con los resultados', fakeAsync(() => {
    const { fixture, componente, html } = montar(equipos(14));
    componente.irA(2);
    fixture.detectChanges();

    escribir(fixture, html, 'equipo 1'); // coincide con Equipo 01 y 10 a 14

    expect(componente.pagina()).toBe(1);
    expect(nombres(html).length).toBe(6);
    expect(html.querySelector('app-paginador button')).toBeNull(); // una sola página: no hay paginador
  }));

  it('un producto del pedido que no está en la página que llegó se conserva', () => {
    const { componente } = montar(equipos(14));
    const carrito = TestBed.inject(CarritoService);
    carrito.fijarCantidad(producto('e14', 'Equipo 14'), 2); // está en la página 2

    componente.cargar(); // vuelve a pedir la página 1

    expect(carrito.cantidadDe('e14')).toBe(2);
  });

  it('si falla la carga muestra el motivo y Reintentar vuelve a pedir', () => {
    const { fixture, html } = montar([]);
    listar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.componentInstance.cargar();
    fixture.detectChanges();

    expect(html.textContent).toContain(MENSAJE_SIN_CONEXION);

    listar.and.callFake(backend([producto('1', 'Tractor')]));
    (Array.from(html.querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar')) as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(nombres(html)).toEqual(['Tractor']);
  });
});
