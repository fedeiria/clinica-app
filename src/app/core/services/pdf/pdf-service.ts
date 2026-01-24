import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';

import { IClinicalHistoryData } from '../../../shared/models/interfaces/clinical-history/iclinical-history-data';
import { CLINIC_LOGO_BASE64 } from '../../../shared/models/constants/clinic_logo_pdf';

@Injectable({
  providedIn: 'root',
})
export class PdfService {

  constructor() { }

  /**
   * Método principal para exportar la historia clínica
   */
  public generateClinicalHistoryPdf(record: IClinicalHistoryData): void {
    const doc = new jsPDF();
    let yPosition = 15;

    // 1. Encabezado
    yPosition = this.addHeader(doc, yPosition);

    // 2. Información de la Consulta
    yPosition = this.addInfoSection(doc, record, yPosition);

    // 3. Diagnóstico y Observaciones
    this.addObservations(doc, record.observations, yPosition);

    // 4. Descarga
    const fileName = `Historia_${record.patientSurname}_${new Date().getTime()}.pdf`;
    doc.save(fileName);
  }

  /**
   * Agrega el encabezado del PDF
   * @param doc Instancia jsPDF
   * @param y Posición en el eje Y
   * @returns Nueva posición en el eje Y después del encabezado
   */
  private addHeader(doc: jsPDF, y: number): number {
    doc.addImage(CLINIC_LOGO_BASE64, 'PNG', 10, y, 20, 20);

    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text('Clínica App - Sistema de Gestión', 10, y);
    doc.text(`Fecha de emisión: ${new Date().toLocaleDateString()}`, 200, y, { align: 'right' });

    doc.setFontSize(20);
    doc.setTextColor(220, 53, 69); // Rojo marca
    doc.setFont('helvetica', 'bold');
    doc.text('HISTORIA CLÍNICA', 105, y + 20, { align: 'center' });

    doc.setDrawColor(220, 53, 69);
    doc.line(10, y + 25, 200, y + 25);

    return y + 40;
  }

  /**
   * Agrega la sección de información de la consulta
   * @param doc Instancia jsPDF
   * @param record Registro de historia clínica
   * @param y Posición en el eje Y
   * @returns Nueva posición en el eje Y después de agregar la información
   */
  private addInfoSection(doc: jsPDF, record: IClinicalHistoryData, y: number): number {
    doc.setFontSize(12);
    doc.setTextColor(40);

    const fields = [
      { label: 'PACIENTE:', value: `${record.patientName} ${record.patientSurname}` },
      { label: 'ESPECIALISTA:', value: `Dr. ${record.specialistName} ${record.specialistSurname}` },
      { label: 'ESPECIALIDAD:', value: record.specialty },
      { label: 'FECHA:', value: record.appointmentDate ? new Date(record.appointmentDate).toLocaleDateString() : 'No especificada' },
      { label: 'SIGNOS VITALES:', value: `Peso: ${record.weight}kg | Altura: ${record.height}cm | Temp: ${record.temperature}° | Presión: ${record.bloodPressure}` },
    ];

    fields.forEach(f => {
      doc.setFont('helvetica', 'bold');
      doc.text(f.label, 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(f.value), 60, y);
      y += 10;
    });

    return y + 5;
  }

  /**
   * Agrega las observaciones del paciente
   * @param doc Instancia jsPDF
   * @param observations Observaciones del paciente
   * @param y Posición en el eje Y
   */
  private addObservations(doc: jsPDF, observations: string | undefined, y: number): void {
    doc.setDrawColor(200);
    doc.rect(10, y, 190, 60); // Un recuadro para las observaciones

    doc.setFont('helvetica', 'bold');
    doc.text('DIAGNÓSTICO Y OBSERVACIONES:', 15, y + 10);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    const text = observations || 'Sin observaciones registradas.';
    const splitText = doc.splitTextToSize(text, 180);
    doc.text(splitText, 15, y + 20);
  }
}
