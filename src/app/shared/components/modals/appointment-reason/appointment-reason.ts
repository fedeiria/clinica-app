import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-appointment-reason',
  standalone: false,
  templateUrl: './appointment-reason.html',
  styleUrl: './appointment-reason.scss',
})
export class AppointmentReason {

  @Input() actionType: 'cancelación' | 'rechazo' = 'cancelación';
  @Input() maxChars: number = 200;

  // Eventos para el componente padre
  @Output() onConfirm = new EventEmitter<string>();
  @Output() onCancel = new EventEmitter<void>();

  public reasonForm = new FormGroup({
    reasonText: new FormControl('', [
      Validators.required, 
      Validators.maxLength(this.maxChars)
    ])
  });

  get title(): string {
    return this.actionType === 'rechazo' ? 'Rechazar Turno' : 'Cancelar Turno';
  }

  get colorClass(): string {
    return this.actionType === 'rechazo' ? 'bg-warning text-dark' : 'bg-danger text-white';
  }

  /**
   * Confirma el formulario
   */
  public confirm(): void {
    const value = this.reasonForm.get('reasonText')?.value?.trim() || '';
    
    if (value.length > 0) {
      this.onConfirm.emit(value);
    }
  }

  /**
   * Cierra el modal y limpia el formulario
   */
  public cancelAction(): void {
    this.onCancel.emit(); // Aviso al componente padre que cierre el modal
    this.reasonForm.reset();  // Limpio el formulario al salir
  }
}
