export interface IClinicalReview {
    isConfirmed: boolean;
    appointmentId: string;
    specialistId: string;
    patientId: string;
    rating: number;
    comment: string | null;
    createdAt?: string;
}
