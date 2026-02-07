import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';

@Injectable({
  providedIn: 'root',
})
export class LoginService {

  constructor(private supabaseService: SupabaseService) { }
  
  /**
   * Obtiene los últimos inicios de sesión registrados
   * @param limit Límite de registros a obtener
   * @returns Promesa con la lista de inicios de sesión
   */
  public async getLatestLogins(limit: number): Promise<any[]> {
    const { data, error } = await this.supabaseService.client
      .from('logins')
      .select(`id, login_time, user_agent,
        users (email, name, surname)`)
      .order('login_time', { ascending: false })
      .limit(limit);

    if (error) throw error;
    
    // Mapeo para aplanar el objeto y que sea fácil de filtrar
    return data.map((log: any) => ({
      id: log.id,
      time: log.login_time,
      userAgent: log.user_agent,
      email: log.users?.email || 'Desconocido',
      fullName: `${log.users?.name || ''} ${log.users?.surname || ''}`
    }));
  }
}
