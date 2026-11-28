import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';
import { NotificacionService } from '../ui/notificacion.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const notificaciones = inject(NotificacionService);
  const token = authService.getToken();

  // Solo agregar JWT a requests del backend API.
  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const request = isApiRequest && token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      // 401 en una request autenticada = token vencido o inválido (no aplica al propio login)
      const esLogin = req.url.endsWith('/usuarios/login');
      if (error.status === 401 && token && !esLogin) {
        authService.logout();
        router.navigate(['/login']);
        notificaciones.info(motivoDeCierre(error));
      }

      // Solo se avisa lo transversal (sesión y permisos); el resto lo muestra cada pantalla con su propio texto
      if (error.status === 403) {
        notificaciones.error(error.error?.message ?? 'No tenés permisos para realizar esta acción.');
      }

      return throwError(() => error);
    })
  );
};

/**
 * Por qué se cerró la sesión. El back manda un código cuando el token sigue vigente pero la cuenta
 * cambió (desactivada, eliminada o con otro rol); sin código, el token venció o es inválido.
 */
export function motivoDeCierre(error: HttpErrorResponse): string {
  switch (error.error?.codigo) {
    case 'usuario_desactivado': return 'Tu usuario fue desactivado. Consultá con el administrador.';
    case 'usuario_inexistente': return 'Tu usuario ya no existe. Iniciá sesión con otra cuenta.';
    case 'sesion_desactualizada': return 'Cambiaron los permisos de tu usuario. Iniciá sesión de nuevo.';
    default: return 'Tu sesión venció. Volvé a iniciar sesión.';
  }
}
