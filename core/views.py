from rest_framework import viewsets, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Patient, MedicalItem, Prescription, Invoice
from .serializers import PatientSerializer, MedicalItemSerializer, PrescriptionSerializer, InvoiceSerializer

class PatientViewSet(viewsets.ModelViewSet):
    queryset = Patient.objects.all().order_by('-admission_date')
    serializer_class = PatientSerializer

class MedicalItemViewSet(viewsets.ModelViewSet):
    queryset = MedicalItem.objects.all().order_by('category', 'name')
    serializer_class = MedicalItemSerializer

class PrescriptionViewSet(viewsets.ModelViewSet):
    queryset = Prescription.objects.all().order_by('-created_at')
    serializer_class = PrescriptionSerializer

    def get_queryset(self):
        queryset = Prescription.objects.all().order_by('-created_at')
        is_billed = self.request.query_params.get('is_billed')
        if is_billed is not None:
            queryset = queryset.filter(is_billed=is_billed == 'true')
        return queryset

class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.all().order_by('-created_at')
    serializer_class = InvoiceSerializer

@api_view(['POST'])
def populate_default_items(request):
    default_items = [
        # Room Rent
        {'name': 'General Ward bed charge (Daily)', 'category': 'Room Rent', 'unit_price': 150.00},
        {'name': 'Semi-Private Room rent (Daily)', 'category': 'Room Rent', 'unit_price': 300.00},
        {'name': 'Private Suite rent (Daily)', 'category': 'Room Rent', 'unit_price': 600.00},
        {'name': 'ICU Bed charge (Daily)', 'category': 'Room Rent', 'unit_price': 1200.00},
        # Consultations
        {'name': 'General Physician Consultation', 'category': 'Consultation', 'unit_price': 50.00},
        {'name': 'Cardiologist Specialist Consultation', 'category': 'Consultation', 'unit_price': 150.00},
        {'name': 'Neurologist Specialist Consultation', 'category': 'Consultation', 'unit_price': 180.00},
        # Laboratory / Diagnostics
        {'name': 'Complete Blood Count (CBC)', 'category': 'Lab Test', 'unit_price': 45.00},
        {'name': 'Basic Metabolic Panel (BMP)', 'category': 'Lab Test', 'unit_price': 75.00},
        {'name': 'Chest X-Ray', 'category': 'Lab Test', 'unit_price': 120.00},
        {'name': 'MRI Brain Scan', 'category': 'Lab Test', 'unit_price': 650.00},
        # Pharmacy / Medications
        {'name': 'Amoxicillin 500mg', 'category': 'Pharmacy', 'unit_price': 12.50},
        {'name': 'Atorvastatin 20mg', 'category': 'Pharmacy', 'unit_price': 22.00},
        {'name': 'Metformin 500mg', 'category': 'Pharmacy', 'unit_price': 8.75},
        {'name': 'Ibuprofen 400mg', 'category': 'Pharmacy', 'unit_price': 5.50},
    ]
    
    created_count = 0
    for item in default_items:
        obj, created = MedicalItem.objects.get_or_create(
            name=item['name'],
            category=item['category'],
            defaults={'unit_price': item['unit_price']}
        )
        if created:
            created_count += 1
            
    return Response({'message': f'Populated {created_count} new medical catalog items.'}, status=status.HTTP_200_OK)
