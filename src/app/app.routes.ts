import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth/auth-guard';

export const routes: Routes = [
    // 1. Redirección Inicial (Redirige a la pagina de bienvenida)
    {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/public/components/welcome/welcome').then(c => c.Welcome)
    },
    
    // 2. Autenticación (rutas públicas)
    {
        path: 'login',
        loadComponent: () => import('./features/auth/components/login/login').then(c => c.Login)
    },
    {
        path: 'register',
        loadComponent: () => import('./features/auth/components/register/register').then(c => c.Register)
    },

    // 3. Dashboard
    {
        path: 'dashboard',
        canActivate: [authGuard],
        loadChildren: () => import('./features/dashboard/dashboard-module').then(m => m.DashboardModule),
    },

    // 4. Page not found (404)
    {
        path: 'page-not-found',
        loadComponent: () => import('./shared/components/page-not-found/page-not-found').then(c => c.PageNotFound)
    },
    
    // 5. Wilcard (atrapa cualquier URL no definida y la redirige al template 404)
    {
        path: '**',
        redirectTo: 'page-not-found'
    }
];
