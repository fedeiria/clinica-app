export interface IMedicalSchedule {
    id: string;
    specialistId: string;
    dayOfWeek: number;
    dayName: string;
    slots: ITimeSlot[];
}

export interface IDaySchedule {
    scheduleId: string | null;
    dayOfWeek: number;
    dayName: string;
    isActive: boolean;
    slots: ITimeSlot[];
}

export interface ITimeSlot {
    start: string;
    end: string;
    duration: number;
}
