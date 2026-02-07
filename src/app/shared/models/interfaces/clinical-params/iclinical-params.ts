export interface IClinicalParams {
    opening_time: string;
    closing_time: string;
    appointment_duration_minutes: number;
    max_appointment_days: number;
    business_days: number[];
    recaptcha_enabled: boolean;
    is_active?: boolean;
    updated_at?: string;
}
