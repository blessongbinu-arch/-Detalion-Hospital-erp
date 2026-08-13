from django.contrib import admin
from .models import Patient, MedicalItem, Prescription, Invoice

# Register your models here.
admin.site.register(Patient)
admin.site.register(MedicalItem)
admin.site.register(Prescription)
admin.site.register(Invoice)

# Customize the admin panel header and redirect "VIEW SITE" link to React frontend
admin.site.site_header = "AURA ERP Administration"
admin.site.site_title = "AURA Admin Portal"
admin.site.index_title = "Hospital Database Administration"
admin.site.site_url = "http://localhost:5173"
