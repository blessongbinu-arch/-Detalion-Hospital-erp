const API_BASE = 'http://127.0.0.1:8000/api';

export interface Patient {
    id?: number;
    patient_id: string;
    name: string;
    age: number;
    gender: string;
    phone: string;
    insurance_provider: string;
    policy_number: string;
    insurance_coverage_pct: number;
    admission_date: string;
    discharge_date: string | null;
    ward_category: string;
    attending_doctor: string;
    history_notes: string;
    is_active: boolean;
}

export interface MedicalItem {
    id?: number;
    name: string;
    category: 'Room Rent' | 'Consultation' | 'Lab Test' | 'Pharmacy' | 'Other';
    unit_price: number;
}

export interface PrescribedMed {
    id?: number;
    name: string;
    dosage: string;
    qty: number;
    unit_price: number;
}

export interface Prescription {
    id?: number;
    patient: number;
    patient_name?: string;
    patient_id_val?: string;
    doctor_notes: string;
    meds_json: string;
    meds?: PrescribedMed[];
    created_at?: string;
    is_billed?: boolean;
}

export interface Invoice {
    id?: number;
    patient: number;
    prescription?: number | null;
    total_charges: number;
    insurance_covered: number;
    patient_due: number;
    is_paid?: boolean;
    created_at?: string;
    patient_details?: Patient;
    prescription_details?: Prescription;
}

export const api = {
    // Patients
    getPatients: async (): Promise<Patient[]> => {
        const res = await fetch(`${API_BASE}/patients/`);
        return res.json();
    },
    createPatient: async (patient: Patient): Promise<Patient> => {
        const res = await fetch(`${API_BASE}/patients/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patient),
        });
        return res.json();
    },
    updatePatient: async (id: number, patient: Partial<Patient>): Promise<Patient> => {
        const res = await fetch(`${API_BASE}/patients/${id}/`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patient),
        });
        return res.json();
    },

    // Medical Catalog Items
    getItems: async (): Promise<MedicalItem[]> => {
        const res = await fetch(`${API_BASE}/items/`);
        return res.json();
    },
    createItem: async (item: MedicalItem): Promise<MedicalItem> => {
        const res = await fetch(`${API_BASE}/items/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
        });
        return res.json();
    },
    populateDefaults: async (): Promise<{ message: string }> => {
        const res = await fetch(`${API_BASE}/populate-defaults/`, { method: 'POST' });
        return res.json();
    },

    // Prescriptions
    getPrescriptions: async (isBilled?: boolean): Promise<Prescription[]> => {
        const query = isBilled !== undefined ? `?is_billed=${isBilled}` : '';
        const res = await fetch(`${API_BASE}/prescriptions/${query}`);
        return res.json();
    },
    createPrescription: async (prescription: Partial<Prescription>): Promise<Prescription> => {
        const res = await fetch(`${API_BASE}/prescriptions/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(prescription),
        });
        return res.json();
    },
    updatePrescription: async (id: number, data: Partial<Prescription>): Promise<Prescription> => {
        const res = await fetch(`${API_BASE}/prescriptions/${id}/`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },

    // Invoices
    getInvoices: async (): Promise<Invoice[]> => {
        const res = await fetch(`${API_BASE}/invoices/`);
        return res.json();
    },
    createInvoice: async (invoice: Partial<Invoice>): Promise<Invoice> => {
        const res = await fetch(`${API_BASE}/invoices/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invoice),
        });
        return res.json();
    },
    updateInvoice: async (id: number, data: Partial<Invoice>): Promise<Invoice> => {
        const res = await fetch(`${API_BASE}/invoices/${id}/`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
};
