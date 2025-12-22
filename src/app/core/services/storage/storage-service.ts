import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';

@Injectable({
  providedIn: 'root'
})
export class StorageService {

  private readonly BUCKET_NAME = 'documents';

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Guarda la imagen de perfil en el Storage de Supabase. Si hay una imagen previa del usuario, entonces la actualiza
   * @param userId ID del usuario
   * @param base64Data Imagen a insertar en formato base64
   * @returns Promise<string>
   */
  async uploadProfileImage(userId: string, base64Data: string): Promise<string> {
    if (!base64Data) throw new Error('No se proporcionó imagen.');

    // Extraigo el contenido real del Base64 y el tipo MIME
    const mimeType = base64Data.match(/data:(.*?);base64/)?.[1] || 'image/jpeg';
    const base64Content = base64Data.split(',')[1];

    // Convierto Base64 a Binary (Blob)
    const byteCharacters = atob(base64Content);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const fileBlob = new Blob([byteArray], { type: mimeType });

    await this.deleteOldImages(userId);

    // Genero nombre de archivo con extensión correcta
    const extension = mimeType.split('/')[1];
    const fileName = `profile_${Date.now()}.${extension}`;
    const filePath = `${userId}/${fileName}`;

    // Subo a Supabase
    const { error: uploadError } = await this.supabaseService.client.storage
      .from(this.BUCKET_NAME)
      .upload(filePath, fileBlob, {
        cacheControl: '3600',
        contentType: mimeType,
        upsert: true
      });

    if (uploadError) throw uploadError;

    // obtengo la URL de la imagen almacenada en Supabase
    const { data: urlData } = this.supabaseService.client.storage
      .from(this.BUCKET_NAME)
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  }

  /**
   * Borra todos los archivos dentro de la carpeta del usuario
   */
  private async deleteOldImages(userId: string): Promise<void> {
    // Listar archivos en la carpeta del usuario
    const { data: files, error: listError } = await this.supabaseService.client.storage
      .from(this.BUCKET_NAME)
      .list(userId);

    if (listError) {
      console.error('Error listando archivos para borrar: ', listError.message);
      return;
    }

    if (files && files.length > 0) {
      // Mapeo los nombres para incluir la ruta de la carpeta
      const filesToRemove = files.map(f => `${userId}/${f.name}`);

      const { error: deleteError } = await this.supabaseService.client.storage
        .from(this.BUCKET_NAME)
        .remove(filesToRemove);

      if (deleteError) {
        console.error('Error al eliminar archivos antiguos: ', deleteError.message);
      }
    }
  }
}