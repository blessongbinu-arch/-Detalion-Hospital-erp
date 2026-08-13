from rest_framework import serializers
from .models import Patient, MedicalItem, Prescription, Invoice
import json

class PatientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = '__all__'

class MedicalItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = MedicalItem
        fields = '__all__'

class PrescriptionSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.name')
    patient_id_val = serializers.ReadOnlyField(source='patient.patient_id')
    meds = serializers.SerializerMethodField()

    class Meta:
        model = Prescription
        fields = ['id', 'patient', 'patient_name', 'patient_id_val', 'doctor_notes', 'meds_json', 'meds', 'created_at', 'is_billed']

    def get_meds(self, obj):
        try:
            return json.loads(obj.meds_json)
        except Exception:
            return []

class InvoiceSerializer(serializers.ModelSerializer):
    patient_details = PatientSerializer(source='patient', read_only=True)
    prescription_details = PrescriptionSerializer(source='prescription', read_only=True)

    class Meta:
        model = Invoice
        fields = '__all__'
