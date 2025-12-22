import { isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { createClient, SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';

import { environment } from '../../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private supabase: SupabaseClient;
  
  // Inyecto PLATFORM_ID para compatibilidad con SSR
  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    
    // Verifico si el código se ejecuta en el navegador (no en el servidor)
    const isBrowser = isPlatformBrowser(this.platformId);

    // Tipificación explícita
    const options: SupabaseClientOptions<'public'> = {
      db: {
        schema: 'public'
      },
      auth: {
        autoRefreshToken: false,
        persistSession: true,
        // Uso window.localStorage SOLO si estoy en el navegador
        storage: isBrowser ? window.localStorage : undefined, 
        flowType: 'pkce'
      },
    };

    this.supabase = createClient(
      environment.supabaseConfig.supabaseUrl,
      environment.supabaseConfig.supabaseKey,
      options
    );
  }

  /**
   * Getter para obtener la instancia del cliente de Supabase.
   * Permite acceder al cliente con this.supabaseService.client
   */
  public get client(): SupabaseClient {
    return this.supabase;
  }
}
