import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { Producto } from '../../shared/models/producto.model';
import { CarritoService } from '../../shared/services/carrito.service';
import { NotificacionService } from '../../shared/ui/notificacion.service';
import { urlImagen } from '../../shared/utils/imagen';
import { mensajeDeErrorHttp } from '../../shared/utils/errores';
import { ProductosService } from '../productos/producto.service';

/** Catálogo del cliente: busca productos y arma el pedido (el carrito vive en CarritoService). */
@Component({
  selector: 'app-seleccion-productos',
  templateUrl: './seleccion-productos.component.html',
  standalone: false,
})
export class SeleccionProductosComponent implements OnInit {
  private readonly productosService = inject(ProductosService);
  private readonly notificaciones = inject(NotificacionService);
  /** Público: la plantilla lee las cantidades y el total directamente. */
  readonly carrito = inject(CarritoService);

  readonly urlImagen = urlImagen;
  readonly porPagina = 12;

  // El estado que cambia la pantalla vive en signals: lo derivado se recalcula solo cuando cambia algo
  /** Productos de la página actual (el backend busca y pagina: no se descarga todo el catálogo). */
  readonly productos = signal<Producto[]>([]);
  readonly busqueda = signal('');
  readonly pagina = signal(1);
  readonly totalPaginas = signal(1);
  /** Cuántos productos coinciden con la búsqueda, en todas las páginas. */
  readonly total = signal(0);
  /** Lo que muestra la grilla (alias de la página actual, para la plantilla). */
  readonly visibles = computed(() => this.productos());
  cargando = true;
  error = '';

  /** Cada pedido cancela el anterior: si el usuario cambia de página rápido, gana el último. */
  private readonly pedidos$ = new Subject<void>();
  /** Se espera a que el usuario deje de escribir para buscar. */
  private readonly busqueda$ = new Subject<void>();

  constructor() {
    this.pedidos$
      .pipe(
        switchMap(() =>
          this.productosService
            .listar({ pagina: this.pagina(), porPagina: this.porPagina, busqueda: this.busqueda().trim() || undefined })
            .pipe(
              map((respuesta) => ({ respuesta, fallo: null as unknown })),
              catchError((fallo: unknown) => of({ respuesta: null, fallo })),
            ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ respuesta, fallo }) => {
        this.cargando = false;
        if (!respuesta) {
          this.error = mensajeDeErrorHttp(fallo, 'No se pudo cargar el catálogo de productos.');
          return;
        }
        this.productos.set(respuesta.data);
        this.total.set(respuesta.paginacion?.total ?? respuesta.data.length);
        this.totalPaginas.set(respuesta.paginacion?.totalPaginas ?? 1);
        // El pedido guardado puede tener precios o stock viejos: se corrigen con los productos que llegaron
        if (this.carrito.actualizarProductos(respuesta.data, { soloLosRecibidos: true })) {
          this.notificaciones.info('Actualizamos tu pedido: cambió el precio o el stock de algún producto.');
        }
      });

    this.busqueda$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => {
      this.pagina.set(1);
      this.cargar();
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  /** Pide la página actual al backend. También lo usa Reintentar. */
  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.pedidos$.next();
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.busqueda$.next();
  }

  irA(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  etiquetaStock(producto: Producto): string {
    if (producto.stock <= 0) return 'Sin stock';
    if (producto.stock === 1) return 'Última unidad';
    return `${producto.stock} disponibles`;
  }
}
