from django.db import models

class Patient(models.Model):
    patient_id = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=100)
    age = models.IntegerField()
    gender = models.CharField(max_length=10)
    phone = models.CharField(max_length=20, blank=True)
    insurance_provider = models.CharField(max_length=100, blank=True)
    policy_number = models.CharField(max_length=50, blank=True)
    insurance_coverage_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0.0)
    admission_date = models.DateTimeField()
    discharge_date = models.DateTimeField(null=True, blank=True)
    ward_category = models.CharField(max_length=50, default='General Ward') # General Ward, Semi-Private, Private Suite, ICU
    attending_doctor = models.CharField(max_length=100)
    history_notes = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.patient_id})"

class MedicalItem(models.Model):
    CATEGORY_CHOICES = [
        ('Room Rent', 'Room Rent'),
        ('Consultation', 'Consultation'),
        ('Lab Test', 'Lab Test'),
        ('Pharmacy', 'Pharmacy'),
        ('Other', 'Other')
    ]
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.name} - {self.category} (${self.unit_price})"

class Prescription(models.Model):
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='prescriptions')
    doctor_notes = models.TextField(blank=True)
    meds_json = models.TextField(default='[]')  # Stores JSON list of prescribed items: [{"id": 1, "name": "Aspirin", "dosage": "100mg", "qty": 10, "unit_price": 2.50}]
    created_at = models.DateTimeField(auto_now_add=True)
    is_billed = models.BooleanField(default=False)

    def __str__(self):
        return f"Prescription for {self.patient.name} on {self.created_at.strftime('%Y-%m-%d')}"

class Invoice(models.Model):
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='invoices')
    prescription = models.ForeignKey(Prescription, on_delete=models.SET_NULL, null=True, blank=True)
    total_charges = models.DecimalField(max_digits=10, decimal_places=2)
    insurance_covered = models.DecimalField(max_digits=10, decimal_places=2)
    patient_due = models.DecimalField(max_digits=10, decimal_places=2)
    is_paid = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Invoice for {self.patient.name} - Total: ${self.total_charges} (Paid: {self.is_paid})"
