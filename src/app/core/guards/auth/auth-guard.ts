import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, switchMap, take } from 'rxjs';

import { UserService } from '../../services/user/user-service';
import { AuthService } from '../../services/auth/auth-service';

export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const userService = inject(UserService);
  const authService = inject(AuthService);

  return authService.authReady$.pipe(
    // Espero a que el servicio termine de inicializarse (evita rebotes al recargar)
    filter(isReady => isReady),
    
    // Cambio al flujo del usuario
    switchMap(() => userService.currentUser$),
    
    // Tomo la primera emisión válida (usuario o null) y cierro el flujo
    take(1),
    
    map(user => {
      if (user) {
        return true; // Usuario autenticado, permite el acceso
      }

      // Usuario no autenticado: Redirijo al login
      console.warn('Acceso denegado: Redirigiendo al login');
      return router.createUrlTree(['/login']);
    })
  );
};
