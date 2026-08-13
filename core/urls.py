from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PatientViewSet, MedicalItemViewSet, PrescriptionViewSet, InvoiceViewSet, populate_default_items

router = DefaultRouter()
router.register(r'patients', PatientViewSet)
router.register(r'items', MedicalItemViewSet)
router.register(r'prescriptions', PrescriptionViewSet)
router.register(r'invoices', InvoiceViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('populate-defaults/', populate_default_items, name='populate-defaults'),
]
