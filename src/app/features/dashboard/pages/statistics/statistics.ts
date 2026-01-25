import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { ChartData } from 'chart.js/auto';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import 'chart.js/auto';

import { ModalService } from '../../../../core/services/modals/modal-service';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { IAppointmentData } from '../../../../shared/models/interfaces/appointment/iappointment-data';
import { UserService } from '../../../../core/services/user/user-service';
import { CHART_PALETTE, CLINIC_COLORS } from '../../../../shared/models/constants/clinic_chart_colors';

@Component({
  selector: 'app-statistics',
  standalone: false,
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss',
})
export class Statistics implements OnInit {

  // Spinner de carga
  public isLoading: boolean = false;

  // Array para obtener todos los usuarios
  public users: IUserProfile[] = [];

  // Array para obtener todos los turnos
  public appointments: IAppointmentData[] = [];

  // Observable del perfil de usuario
  public user$: Observable<IUserProfile | null> | undefined;

  // Propiedades de los gráficos
  public specialtyChartData?: ChartData<'pie'>;
  public dayChartData?: ChartData<'line'>;
  public patientsBySpecialtyChartData?: ChartData<'bar'>;
  public specialistsBySpecialtyChartData?: ChartData<'doughnut'>;

  // Configuración común para todos los gráficos
  public chartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,

    animation: {
      duration: 1000,
      easing: 'easeOutQuart'
    },

    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: {
          // --- Uso de Constante ---
          color: CLINIC_COLORS.textMain,
          usePointStyle: true,
          padding: 20,
          font: {
            family: "'Inter', 'Segoe UI', sans-serif",
            size: 12,
            weight: 'bold'
          }
        }
      },
      tooltip: {
        // --- Uso de Constante ---
        backgroundColor: CLINIC_COLORS.tooltipBg,
        titleFont: { size: 14, weight: 'bold' },
        bodyFont: { size: 13 },
        padding: 12,
        cornerRadius: 8,
        displayColors: true
      }
    },

    scales: {
      x: {
        grid: { display: false },
        ticks: {
          // --- Uso de Constante ---
          color: CLINIC_COLORS.textMuted
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          // --- Uso de Constante ---
          color: CLINIC_COLORS.gridLines
        },
        ticks: {
          // --- Uso de Constante ---
          color: CLINIC_COLORS.textMuted,
          stepSize: 1,
          precision: 0
        }
      }
    }
  };

  constructor(private appointmentsService: AppointmentsService, private modalService: ModalService, private userService: UserService) {
    this.user$ = this.userService.currentUser$;
  }

  async ngOnInit(): Promise<void> {
    await this.loadAllData();
  }

  /**
   * Retorna las opciones base pero con el cutout específico para la dona
   */
  get doughnutOptions(): ChartOptions<'doughnut'> {
    return {
      ...this.chartOptions,
      cutout: '70%',
      plugins: {
        ...this.chartOptions?.plugins,
        legend: {
          ...this.chartOptions?.plugins?.legend,
          display: true
        }
      }
    } as ChartOptions<'doughnut'>;
  }

  /**
   * Carga todos los datos necesarios en paralelo para optimizar performance
   */
  private async loadAllData(): Promise<void> {
    this.isLoading = true;

    try {
      // Promise.all lanza todas las peticiones simultáneamente
      const [users, appointments, patientsCount, specialistsCount] = await Promise.all([
        this.userService.getAllUsers(),
        this.appointmentsService.getAllAppointments(),
        this.appointmentsService.getPatientsCountBySpecialty(),
        this.userService.getSpecialistsCountBySpecialty()
      ]);

      this.users = users;
      this.appointments = appointments;

      // Proceso los gráficos localmente con los datos ya obtenidos o los específicos
      this.processSpecialtyData();
      this.processDailyData();

      // Mapeo directo de las respuestas de conteo
      this.setupCountCharts(patientsCount, specialistsCount);
    }
    catch (error) {
      console.error('[Statistics.ts] Error al cargar datos: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Cliníca App',
        content: 'No se pudieron obtener los datos estadísticos. Por favor, recargue la página y reintente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Procesa los datos de especialidades para el gráfico de torta 
   */
  private processSpecialtyData(): void {
    const specialtyCounts = this.appointments.reduce((acc, app) => {
      acc[app.specialty] = (acc[app.specialty] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const labels = Object.keys(specialtyCounts);

    this.specialtyChartData = {
      labels: labels,
      datasets: [{
        data: Object.values(specialtyCounts),
        // Usamos los colores de la paleta según el índice
        backgroundColor: labels.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };
  }

  /**
   * Procesa los datos diarios para el gráfico de líneas (Tendencia temporal)
   */
  private processDailyData(): void {
    const dailyCounts: Record<string, number> = {};

    this.appointments
      .filter(app => !!app.specialistId && app.appointmentDate)
      .forEach(app => {
        // 1. Convierto a Date con seguridad
        const date = new Date(app.appointmentDate!);

        // 2. Normalizo la fecha (uso UTC por seguridad porque los datos vienen de la DB)
        const day = String(date.getUTCDate()).padStart(2, '0');
        const month = String(date.getUTCMonth() + 1).padStart(2, '0');
        const year = date.getUTCFullYear();

        const dateKey = `${day}/${month}/${year}`;
        dailyCounts[dateKey] = (dailyCounts[dateKey] || 0) + 1;
      });

    // 3. Ordeno cronológicamente
    const sortedLabels = Object.keys(dailyCounts).sort((a, b) => {
      const [d1, m1, y1] = a.split('/').map(Number);
      const [d2, m2, y2] = b.split('/').map(Number);
      return new Date(y1, m1 - 1, d1).getTime() - new Date(y2, m2 - 1, d2).getTime();
    });

    // 4. Configuro el Dataset con los colores de la clínica
    this.dayChartData = {
      labels: sortedLabels,
      datasets: [{
        label: 'Turnos Solicitados',
        data: sortedLabels.map(label => dailyCounts[label]),

        // Estética de la línea
        fill: true,
        borderColor: CLINIC_COLORS.primary, // Azul
        backgroundColor: 'rgba(78, 115, 223, 0.15)', // El mismo azul con transparencia para el área

        // Suavizado y puntos
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: CLINIC_COLORS.primary,
        pointBorderColor: '#fff',
        pointHoverRadius: 6,
        pointHoverBackgroundColor: CLINIC_COLORS.primary,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2
      }]
    };
  }

  /**
   * Configura los gráficos de conteo de pacientes y especialistas por especialidad
   * @param patientsCount Cantidad de pacientes por especialidad
   * @param specialistsCount Cantidad de especialistas por especialidad
   */
  private setupCountCharts(patientsCount: any[], specialistsCount: any[]): void {
    // Gráfico de Barras: Pacientes por Especialidad
    this.patientsBySpecialtyChartData = {
      labels: patientsCount.map(item => item.specialty),
      datasets: [{
        label: 'Pacientes por Especialidad',
        data: patientsCount.map(item => item.count),
        // Mapeamos cada barra a un color de la paleta fija
        backgroundColor: patientsCount.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
        borderRadius: 5, // Un toque estético para redondear las puntas de las barras
      }]
    };

    // Gráfico de Dona: Staff Médico por Especialidad
    this.specialistsBySpecialtyChartData = {
      labels: specialistsCount.map(item => item.specialty),
      datasets: [{
        label: 'Especialistas por Especialidad',
        data: specialistsCount.map(item => item.count),
        // Mapeo cada sección de la dona a un color de la paleta
        backgroundColor: specialistsCount.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
        hoverOffset: 15, // Hace que la sección resalte más al pasar el mouse
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };
  }
}
