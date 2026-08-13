import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Users, 
  FileText, 
  DollarSign, 
  Clipboard, 
  Search, 
  Printer, 
  Settings, 
  UserPlus, 
  Shield, 
  Clock, 
  Database,
  Grid,
  Eye
} from 'lucide-react';
import { api, Patient, MedicalItem, Prescription, Invoice, PrescribedMed } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'patients' | 'doctor' | 'pharmacy' | 'catalog'>('dashboard');
  
  // State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [items, setItems] = useState<MedicalItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals & Selection
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [checkoutPatient, setCheckoutPatient] = useState<Patient | null>(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

  // Admit Form State
  const [admitForm, setAdmitForm] = useState({
    patient_id: '',
    name: '',
    age: 30,
    gender: 'Male',
    phone: '',
    insurance_provider: '',
    policy_number: '',
    insurance_coverage_pct: 80,
    ward_category: 'General Ward',
    attending_doctor: '',
    history_notes: '',
  });

  // Doctor Form State
  const [selectedPatientForRx, setSelectedPatientForRx] = useState<number | ''>('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [rxMeds, setRxMeds] = useState<PrescribedMed[]>([]);
  const [currentMedSearch, setCurrentMedSearch] = useState('');

  // Pharmacy/Billing Form State
  const [checkoutWardDays, setCheckoutWardDays] = useState(1);
  const [checkoutConsultCount, setCheckoutConsultCount] = useState(1);
  const [checkoutLabTests, setCheckoutLabTests] = useState<MedicalItem[]>([]);

  // Load Data
  const loadAllData = async () => {
    try {
      setLoading(true);
      const patList = await api.getPatients();
      let itemList = await api.getItems();
      
      // Auto-populate default medications and items if catalog is empty
      if (itemList.length === 0) {
        await api.populateDefaults();
        itemList = await api.getItems();
      }
      
      const rxList = await api.getPrescriptions();
      const invList = await api.getInvoices();
      
      setPatients(patList);
      setItems(itemList);
      setPrescriptions(rxList);
      setInvoices(invList);
    } catch (e) {
      console.error("Failed to load ERP data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handlePopulateDefaults = async () => {
    await api.populateDefaults();
    loadAllData();
  };

  // Submit Patient Admission
  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = 'PAT-' + Math.floor(1000 + Math.random() * 9000);
    const newPat = await api.createPatient({
      ...admitForm,
      patient_id: pid,
      admission_date: new Date().toISOString(),
      discharge_date: null,
      is_active: true,
    });
    setPatients([newPat, ...patients]);
    setShowAdmitModal(false);
    // Reset form
    setAdmitForm({
      patient_id: '',
      name: '',
      age: 30,
      gender: 'Male',
      phone: '',
      insurance_provider: '',
      policy_number: '',
      insurance_coverage_pct: 80,
      ward_category: 'General Ward',
      attending_doctor: '',
      history_notes: '',
    });
  };

  // Rx Medications Helpers
  const addRxMed = (item: MedicalItem) => {
    const existing = rxMeds.find(m => m.name === item.name);
    if (existing) {
      setRxMeds(rxMeds.map(m => m.name === item.name ? { ...m, qty: m.qty + 1 } : m));
    } else {
      setRxMeds([...rxMeds, { name: item.name, dosage: '1 tab daily', qty: 1, unit_price: item.unit_price }]);
    }
    setCurrentMedSearch('');
  };

  const removeRxMed = (index: number) => {
    setRxMeds(rxMeds.filter((_, i) => i !== index));
  };

  const updateRxMedDosage = (index: number, dosage: string) => {
    setRxMeds(rxMeds.map((m, i) => i === index ? { ...m, dosage } : m));
  };

  const updateRxMedQty = (index: number, qty: number) => {
    setRxMeds(rxMeds.map((m, i) => i === index ? { ...m, qty: Math.max(1, qty) } : m));
  };

  // Submit Prescription
  const handleRxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForRx || rxMeds.length === 0) return alert("Select patient and add medicines");
    
    // Update patient history notes with doctor notes
    const patientObj = patients.find(p => p.id === Number(selectedPatientForRx));
    if (patientObj) {
      await api.updatePatient(patientObj.id!, {
        history_notes: `${patientObj.history_notes}\n[Prescription ${new Date().toLocaleDateString()}] ${doctorNotes}`.trim()
      });
    }

    await api.createPrescription({
      patient: Number(selectedPatientForRx),
      doctor_notes: doctorNotes,
      meds_json: JSON.stringify(rxMeds),
      is_billed: false
    });

    setDoctorNotes('');
    setRxMeds([]);
    setSelectedPatientForRx('');
    alert("Prescription sent to pharmacy billing!");
    loadAllData();
  };

  // Load Prescription for Checkout
  const initCheckout = (rx: Prescription) => {
    const pat = patients.find(p => p.id === rx.patient);
    if (!pat) return;
    setSelectedPrescription(rx);
    setCheckoutPatient(pat);
    
    // Auto-calculate admission stay duration
    const admitDate = new Date(pat.admission_date);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - admitDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
    setCheckoutWardDays(diffDays);

    setCheckoutConsultCount(1);
    setCheckoutLabTests([]);
    setShowCheckoutModal(true);
  };

  // Calculate dynamic invoice numbers
  const calcInvoiceCharges = () => {
    if (!checkoutPatient || !selectedPrescription) return { subtotal: 0, insCovered: 0, patDue: 0 };
    
    // Find room charge item
    const roomItem = items.find(i => i.category === 'Room Rent' && i.name.toLowerCase().includes(checkoutPatient.ward_category.toLowerCase().split(' ')[0]));
    const roomRate = roomItem ? Number(roomItem.unit_price) : 150.00;
    const roomTotal = roomRate * checkoutWardDays;

    // Doctor consultations charge
    const docItem = items.find(i => i.category === 'Consultation' && i.name.toLowerCase().includes('physician')) || items.find(i => i.category === 'Consultation');
    const docRate = docItem ? Number(docItem.unit_price) : 50.00;
    const docTotal = docRate * checkoutConsultCount;

    // Lab tests charges
    const labsTotal = checkoutLabTests.reduce((acc, item) => acc + Number(item.unit_price), 0);

    // Meds charges (from prescription)
    const rx = JSON.parse(selectedPrescription.meds_json) as PrescribedMed[];
    const medsTotal = rx.reduce((acc, med) => acc + (Number(med.unit_price) * med.qty), 0);

    const subtotal = roomTotal + docTotal + labsTotal + medsTotal;
    const insCovered = (subtotal * Number(checkoutPatient.insurance_coverage_pct)) / 100;
    const patDue = subtotal - insCovered;

    return { subtotal, insCovered, patDue, roomTotal, docTotal, labsTotal, medsTotal };
  };

  // Submit invoice
  const handleCheckoutSubmit = async () => {
    if (!checkoutPatient || !selectedPrescription) return;
    const charges = calcInvoiceCharges();

    // Create Invoice
    await api.createInvoice({
      patient: checkoutPatient.id,
      prescription: selectedPrescription.id,
      total_charges: charges.subtotal,
      insurance_covered: charges.insCovered,
      patient_due: charges.patDue,
      is_paid: false
    });

    // Mark prescription as billed
    await api.updatePrescription(selectedPrescription.id!, { is_billed: true });

    // Mark patient discharge
    await api.updatePatient(checkoutPatient.id!, {
      discharge_date: new Date().toISOString(),
      is_active: false
    });

    setShowCheckoutModal(false);
    setSelectedPrescription(null);
    setCheckoutPatient(null);
    alert("Invoice generated and Patient discharged!");
    loadAllData();
  };

  // Analytics Metrics
  const activeAdmissions = patients.filter(p => p.is_active).length;
  const totalBilled = invoices.reduce((acc, inv) => acc + Number(inv.total_charges), 0);
  const pendingInvoices = invoices.filter(inv => !inv.is_paid).length;
  const patientDues = invoices.reduce((acc, inv) => acc + (inv.is_paid ? 0 : Number(inv.patient_due)), 0);

  return (
    <div className="erp-app">
      {/* Top Navbar */}
      <header className="header no-print">
        <div className="header-container">
          <div className="brand-section">
            <div className="brand-icon-wrapper">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="brand-title">AURA Clinical ERP</h1>
              <p className="brand-subtitle">Integrated EHR, Pharmacy & Billing Dashboard</p>
            </div>
          </div>

          <nav className="navigation">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Grid },
              { id: 'patients', label: 'Patients', icon: Users },
              { id: 'doctor', label: 'Doctor EHR', icon: FileText },
              { id: 'pharmacy', label: 'Pharmacy & Billing', icon: DollarSign },
              { id: 'catalog', label: 'Medical Catalog', icon: Settings },
            ].map(tab => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`nav-button ${active ? 'active' : ''}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-content no-print">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
            <p className="loading-text">Connecting to AURA ERP Server...</p>
          </div>
        ) : (
          <>
            {/* Dashboard Tab */}
            {activeTab === 'dashboard' && (
              <div className="dashboard-view">
                {/* Metric Grid */}
                <div className="metrics-grid">
                  {[
                    { label: 'Active Admissions', value: activeAdmissions, icon: Users, color: 'teal' },
                    { label: 'Total Billed Amount', value: `$${totalBilled.toLocaleString()}`, icon: DollarSign, color: 'blue' },
                    { label: 'Outstanding Invoices', value: pendingInvoices, icon: Clock, color: 'amber' },
                    { label: 'Unpaid Patient Dues', value: `$${patientDues.toLocaleString()}`, icon: Shield, color: 'rose' },
                  ].map((metric, i) => {
                    const Icon = metric.icon;
                    return (
                      <div key={i} className={`metric-card ${metric.color}`}>
                        <div>
                          <p className="metric-label">{metric.label}</p>
                          <p className="metric-value">{metric.value}</p>
                        </div>
                        <div className="metric-icon-wrapper">
                          <Icon className="h-6 w-6" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dashboard layout */}
                <div className="dashboard-grid">
                  {/* Left Column: Recent admissions & Actions */}
                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <h2 className="panel-title">Currently Admitted Patients</h2>
                        <p className="panel-subtitle">Total {patients.filter(p => p.is_active).length} patients staying in various wards</p>
                      </div>
                      <button 
                        onClick={() => setShowAdmitModal(true)}
                        className="btn btn-primary"
                      >
                        <UserPlus className="h-4 w-4" />
                        <span>Admit Patient</span>
                      </button>
                    </div>

                    <div className="table-container">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Patient ID</th>
                            <th>Name</th>
                            <th>Ward</th>
                            <th>Doctor</th>
                            <th>Admit Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {patients.filter(p => p.is_active).slice(0, 5).map((p, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 'bold', color: 'var(--primary)' }}>{p.patient_id}</td>
                              <td>{p.name} ({p.age}y/{p.gender[0]})</td>
                              <td><span className="badge badge-neutral">{p.ward_category}</span></td>
                              <td>Dr. {p.attending_doctor}</td>
                              <td>{new Date(p.admission_date).toLocaleDateString()}</td>
                            </tr>
                          ))}
                          {patients.filter(p => p.is_active).length === 0 && (
                            <tr>
                              <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                                No patients currently admitted
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Billing Quick list */}
                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <h2 className="panel-title">Recent Invoices</h2>
                        <p className="panel-subtitle">History of processed checkouts</p>
                      </div>
                    </div>

                    <div className="recent-invoices-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {invoices.slice(0, 5).map((inv, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', padding: '0.75rem', borderRadius: 'var(--radius-md)' }}>
                          <div>
                            <p style={{ fontWeight: 'bold', fontSize: '0.875rem' }}>{inv.patient_details?.name}</p>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                              {new Date(inv.created_at || '').toLocaleDateString()} • Billed: ${Number(inv.total_charges).toFixed(2)}
                            </p>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span className={`badge ${inv.is_paid ? 'badge-success' : 'badge-warning'}`}>
                              {inv.is_paid ? 'Paid' : 'Unpaid'}
                            </span>
                            <button 
                              onClick={() => setViewInvoice(inv)}
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.6rem' }}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {invoices.length === 0 && (
                        <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                          No invoices generated yet
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Patients Registry Tab */}
            {activeTab === 'patients' && (
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2 className="panel-title">Patient Directory</h2>
                    <p className="panel-subtitle">Database of all current and past patient admissions</p>
                  </div>
                  <button 
                    onClick={() => setShowAdmitModal(true)}
                    className="btn btn-primary"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Admit Patient</span>
                  </button>
                </div>

                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Patient ID</th>
                        <th>Name</th>
                        <th>Stay Details</th>
                        <th>Insurance Details</th>
                        <th>Admission Period</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patients.map((p, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 'bold', color: 'var(--primary)' }}>{p.patient_id}</td>
                          <td>
                            <p style={{ fontWeight: 'bold' }}>{p.name}</p>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.age} years • {p.gender}</p>
                          </td>
                          <td>
                            <p style={{ fontWeight: 'bold' }}>{p.ward_category}</p>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Dr. {p.attending_doctor}</p>
                          </td>
                          <td>
                            {p.insurance_provider ? (
                              <>
                                <p style={{ fontWeight: 'medium' }}>{p.insurance_provider}</p>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cover: {p.insurance_coverage_pct}% • #{p.policy_number}</p>
                              </>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Self Pay</span>
                            )}
                          </td>
                          <td>
                            <p>Admit: {new Date(p.admission_date).toLocaleDateString()}</p>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Discharge: {p.discharge_date ? new Date(p.discharge_date).toLocaleDateString() : 'Active Stay'}
                            </p>
                          </td>
                          <td>
                            <span className={`badge ${p.is_active ? 'badge-success' : 'badge-neutral'}`}>
                              {p.is_active ? 'Admitted' : 'Discharged'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Doctor EHR Tab */}
            {activeTab === 'doctor' && (
              <div className="dashboard-grid">
                {/* Form to submit history/prescribe */}
                <div className="panel">
                  <div className="panel-header">
                    <div>
                      <h2 className="panel-title">EHR Visit Log & Prescription</h2>
                      <p className="panel-subtitle">Enter clinical history and prescribe medicines directly to the pharmacy</p>
                    </div>
                  </div>

                  <form onSubmit={handleRxSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">Select Active Patient</label>
                      <select
                        value={selectedPatientForRx}
                        onChange={(e) => setSelectedPatientForRx(e.target.value ? Number(e.target.value) : '')}
                        required
                        className="form-select"
                      >
                        <option value="">-- Choose Patient --</option>
                        {patients.filter(p => p.is_active).map(p => (
                          <option key={p.id} value={p.id}>{p.name} ({p.patient_id}) - {p.ward_category}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Chief Complaints & Diagnosis (Clinical History)</label>
                      <textarea
                        rows={4}
                        value={doctorNotes}
                        onChange={(e) => setDoctorNotes(e.target.value)}
                        placeholder="Vitals: BP 120/80, Temp 98.6 F. Complaints of sore throat and fever for 3 days. Diagnosed with Acute Tonsillitis..."
                        required
                        className="form-textarea"
                      ></textarea>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                      <h3 style={{ fontSize: '0.875rem', fontWeight: 'bold', color: 'var(--text-main)', marginBottom: '0.5rem' }}>Add Prescription Medications</h3>
                      
                      {/* Search medication */}
                      <div className="search-container">
                        <input
                          type="text"
                          placeholder="Search medicines from catalog..."
                          value={currentMedSearch}
                          onChange={(e) => setCurrentMedSearch(e.target.value)}
                          className="form-input search-input"
                        />
                        <Search className="search-icon" size={16} />
                        
                        {currentMedSearch && (
                          <div className="search-results">
                            {items.filter(i => i.category === 'Pharmacy' && i.name.toLowerCase().includes(currentMedSearch.toLowerCase())).map(item => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => addRxMed(item)}
                                className="search-result-item"
                              >
                                {item.name} (${Number(item.unit_price).toFixed(2)})
                              </button>
                            ))}
                            {items.filter(i => i.category === 'Pharmacy' && i.name.toLowerCase().includes(currentMedSearch.toLowerCase())).length === 0 && (
                              <p style={{ padding: '0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center' }}>No medicines found matching search</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Meds List */}
                      <div className="meds-list">
                        {rxMeds.map((med, index) => (
                          <div key={index} className="med-row">
                            <div className="med-info">
                              <p className="med-name">{med.name}</p>
                              <div className="med-controls">
                                <input
                                  type="text"
                                  placeholder="Dosage instruction"
                                  value={med.dosage}
                                  onChange={(e) => updateRxMedDosage(index, e.target.value)}
                                  className="form-input"
                                  style={{ padding: '0.35rem', fontSize: '0.75rem', width: '200px' }}
                                />
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}>
                                  <span style={{ color: 'var(--text-muted)', fontWeight: '600' }}>Qty:</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={med.qty}
                                    onChange={(e) => updateRxMedQty(index, Number(e.target.value))}
                                    className="form-input"
                                    style={{ padding: '0.35rem', fontSize: '0.75rem', width: '60px' }}
                                  />
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeRxMed(index)}
                              className="btn btn-danger"
                              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ padding: '0.75rem', justifyContent: 'center' }}
                    >
                      Save EHR Visit & Send Prescription
                    </button>
                  </form>
                </div>

                {/* Right Column: Pending RX Queue */}
                <div className="panel">
                  <div className="panel-header">
                    <div>
                      <h2 className="panel-title">Pending Pharmacy Queue</h2>
                      <p className="panel-subtitle">Prescriptions waiting for dispensing and billing</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {prescriptions.filter(rx => !rx.is_billed).map((rx, idx) => (
                      <div key={idx} className="queue-card">
                        <div className="queue-header">
                          <div>
                            <h3 className="queue-title">{rx.patient_name}</h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {rx.patient_id_val}</p>
                          </div>
                          <span className="badge badge-warning">
                            <Clock size={12} />
                            <span>Pending Bill</span>
                          </span>
                        </div>
                        <p className="queue-notes">
                          {rx.doctor_notes}
                        </p>
                        <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <p style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--primary)' }}>Meds Prescribed: {rx.meds?.length || 0}</p>
                          <button
                            onClick={() => { setActiveTab('pharmacy'); initCheckout(rx); }}
                            className="btn btn-secondary"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
                          >
                            Checkout Patient
                          </button>
                        </div>
                      </div>
                    ))}
                    {prescriptions.filter(rx => !rx.is_billed).length === 0 && (
                      <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>No prescriptions in billing queue</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Pharmacy & Billing Tab */}
            {activeTab === 'pharmacy' && (
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2 className="panel-title">Prescription Billing Queue</h2>
                    <p className="panel-subtitle">Dispense medicines and check out active admissions</p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                  {prescriptions.filter(rx => !rx.is_billed).map((rx, idx) => (
                    <div key={idx} className="queue-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', margin: 0, padding: '1.25rem' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <h3 style={{ fontSize: '1rem', fontWeight: 'bold' }}>{rx.patient_name}</h3>
                          <span className="badge badge-info">{rx.patient_id_val}</span>
                        </div>
                        
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                          Visit date: {new Date(rx.created_at || '').toLocaleDateString()}
                        </p>
                        
                        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>
                          <p style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)' }}>Doctor Diagnosis Notes:</p>
                          <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', marginTop: '0.25rem' }}>{rx.doctor_notes || "No notes entered"}</p>
                        </div>

                        <div>
                          <p style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Prescribed Medicines:</p>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {rx.meds?.map((med, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', background: 'var(--bg-secondary)', border: '1px solid var(--border)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-sm)' }}>
                                <span>{med.name} ({med.dosage})</span>
                                <span style={{ fontWeight: 'bold', color: 'var(--text-muted)' }}>Qty: {med.qty} × ${Number(med.unit_price).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => initCheckout(rx)}
                        className="btn btn-primary"
                        style={{ marginTop: '1.25rem', width: '100%', justifyContent: 'center' }}
                      >
                        Calculate Charges & Discharge
                      </button>
                    </div>
                  ))}
                  {prescriptions.filter(rx => !rx.is_billed).length === 0 && (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', gridColumn: 'span 2' }}>
                      <Clipboard size={32} style={{ marginBottom: '0.5rem', color: '#cbd5e1' }} />
                      <p style={{ fontSize: '0.875rem' }}>There are no pending prescriptions in the pharmacy queue</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Catalog Tab */}
            {activeTab === 'catalog' && (
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2 className="panel-title">Medical Rates & Service Catalog</h2>
                    <p className="panel-subtitle">Update unit rates for consultations, rooms, lab tests, and medications</p>
                  </div>
                  {items.length === 0 && (
                    <button
                      onClick={handlePopulateDefaults}
                      className="btn btn-primary"
                    >
                      <Database className="h-4 w-4" />
                      <span>Populate Defaults</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
                  {['Room Rent', 'Consultation', 'Lab Test', 'Pharmacy'].map((cat) => (
                    <div key={cat} style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)' }}>
                      <h3 style={{ fontSize: '0.875rem', fontWeight: 'bold', color: 'var(--text-main)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>{cat}s</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '350px', overflowY: 'auto' }}>
                        {items.filter(i => i.category === cat).map((item, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', background: 'var(--bg-secondary)', border: '1px solid var(--border)', padding: '0.6rem 0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.75rem', fontWeight: '600' }}>
                            <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '140px' }} title={item.name}>{item.name}</span>
                            <span style={{ color: 'var(--primary)' }}>${Number(item.unit_price).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Patient Admission Modal */}
      {showAdmitModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Hospital Patient Admission EHR</h2>
              <button onClick={() => setShowAdmitModal(false)} className="modal-close">×</button>
            </div>
            <form onSubmit={handleAdmitSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Patient Full Name</label>
                    <input
                      type="text"
                      required
                      value={admitForm.name}
                      onChange={(e) => setAdmitForm({ ...admitForm, name: e.target.value })}
                      className="form-input"
                    />
                  </div>
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label">Age</label>
                      <input
                        type="number"
                        required
                        value={admitForm.age}
                        onChange={(e) => setAdmitForm({ ...admitForm, age: Number(e.target.value) })}
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Gender</label>
                      <select
                        value={admitForm.gender}
                        onChange={(e) => setAdmitForm({ ...admitForm, gender: e.target.value })}
                        className="form-select"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Attending Physician</label>
                    <input
                      type="text"
                      required
                      value={admitForm.attending_doctor}
                      onChange={(e) => setAdmitForm({ ...admitForm, attending_doctor: e.target.value })}
                      className="form-input"
                      placeholder="e.g. Dr. Jameson"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ward / Room Category</label>
                    <select
                      value={admitForm.ward_category}
                      onChange={(e) => setAdmitForm({ ...admitForm, ward_category: e.target.value })}
                      className="form-select"
                    >
                      <option value="General Ward">General Ward ($150/d)</option>
                      <option value="Semi-Private">Semi-Private Room ($300/d)</option>
                      <option value="Private Suite">Private Suite ($600/d)</option>
                      <option value="ICU">ICU Ward ($1200/d)</option>
                    </select>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                  <h3 style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Insurance Information</h3>
                  <div className="form-row-3">
                    <div className="form-group">
                      <label className="form-label">Insurance Provider</label>
                      <input
                        type="text"
                        value={admitForm.insurance_provider}
                        onChange={(e) => setAdmitForm({ ...admitForm, insurance_provider: e.target.value })}
                        placeholder="e.g. BlueShield Health"
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Coverage (%)</label>
                      <input
                        type="number"
                        max={100}
                        min={0}
                        value={admitForm.insurance_coverage_pct}
                        onChange={(e) => setAdmitForm({ ...admitForm, insurance_coverage_pct: Number(e.target.value) })}
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Policy ID</label>
                      <input
                        type="text"
                        value={admitForm.policy_number}
                        onChange={(e) => setAdmitForm({ ...admitForm, policy_number: e.target.value })}
                        placeholder="e.g. Pol-230910"
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setShowAdmitModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  Confirm Admission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Checkout & Bill Generation Modal */}
      {showCheckoutModal && checkoutPatient && selectedPrescription && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Compute Discharge & Pharmacy Bill</h2>
              <button onClick={() => setShowCheckoutModal(false)} className="modal-close">×</button>
            </div>
            
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', fontSize: '0.75rem' }}>
                <div>
                  <p style={{ fontWeight: 'bold', color: 'var(--text-muted)' }}>Patient Details:</p>
                  <p style={{ fontSize: '0.875rem', fontWeight: 'bold', marginTop: '0.15rem' }}>{checkoutPatient.name}</p>
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.15rem' }}>ID: {checkoutPatient.patient_id} ({checkoutPatient.age}y/{checkoutPatient.gender})</p>
                </div>
                <div>
                  <p style={{ fontWeight: 'bold', color: 'var(--text-muted)' }}>Ward Details & Ins:</p>
                  <p style={{ fontSize: '0.875rem', fontWeight: 'bold', marginTop: '0.15rem' }}>{checkoutPatient.ward_category} • Dr. {checkoutPatient.attending_doctor}</p>
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.15rem' }}>Insurance Cover: {checkoutPatient.insurance_coverage_pct}% ({checkoutPatient.insurance_provider || 'None'})</p>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Ward Stay Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={checkoutWardDays}
                    onChange={(e) => setCheckoutWardDays(Math.max(1, Number(e.target.value)))}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Consultation Count</label>
                  <input
                    type="number"
                    min={1}
                    value={checkoutConsultCount}
                    onChange={(e) => setCheckoutConsultCount(Math.max(1, Number(e.target.value)))}
                    className="form-input"
                  />
                </div>
              </div>

              {/* Lab tests add */}
              <div>
                <label className="form-label">Include Diagnostic / Lab Tests</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
                  {items.filter(i => i.category === 'Lab Test').map((test) => {
                    const selected = checkoutLabTests.some(t => t.id === test.id);
                    return (
                      <button
                        key={test.id}
                        onClick={() => {
                          if (selected) {
                            setCheckoutLabTests(checkoutLabTests.filter(t => t.id !== test.id));
                          } else {
                            setCheckoutLabTests([...checkoutLabTests, test]);
                          }
                        }}
                        className={`btn`}
                        style={{ 
                          padding: '0.4rem 0.8rem', 
                          fontSize: '0.75rem', 
                          borderRadius: '9999px',
                          background: selected ? 'var(--primary-bg)' : 'var(--bg-secondary)',
                          color: selected ? 'var(--primary)' : 'var(--text-muted)',
                          borderColor: selected ? 'var(--primary-light)' : 'var(--border)'
                        }}
                      >
                        {test.name} (+${Number(test.unit_price).toFixed(2)})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Checkout cost summary */}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <h3 style={{ fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Itemized Estimate Summary</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Room Charges ({checkoutWardDays} days in {checkoutPatient.ward_category}):</span>
                    <span style={{ fontWeight: 'bold' }}>${calcInvoiceCharges().roomTotal?.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Consultation Charges ({checkoutConsultCount} sessions):</span>
                    <span style={{ fontWeight: 'bold' }}>${calcInvoiceCharges().docTotal?.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Pharmacy / Prescribed Medications:</span>
                    <span style={{ fontWeight: 'bold' }}>${calcInvoiceCharges().medsTotal?.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Diagnostics / Lab Tests count ({checkoutLabTests.length}):</span>
                    <span style={{ fontWeight: 'bold' }}>${calcInvoiceCharges().labsTotal?.toFixed(2)}</span>
                  </div>
                  
                  <div style={{ borderTop: '1px solid var(--border)', margin: '0.5rem 0', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '0.875rem' }}>
                    <span>Est. Total Charges:</span>
                    <span>${calcInvoiceCharges().subtotal?.toFixed(2)}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', fontWeight: 'bold' }}>
                    <span>Insurance Split ({checkoutPatient.insurance_coverage_pct}%):</span>
                    <span>-${calcInvoiceCharges().insCovered?.toFixed(2)}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--danger)', fontWeight: '800', fontSize: '1rem', borderTop: '1px dashed var(--border)', paddingTop: '0.5rem' }}>
                    <span>Patient Copay Due:</span>
                    <span>${calcInvoiceCharges().patDue?.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleCheckoutSubmit}
                className="btn btn-primary"
              >
                Generate Invoice & Discharge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Viewer Modal */}
      {viewInvoice && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '780px' }}>
            <div className="modal-header no-print">
              <h2>AURA Patient Discharge Invoice</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  onClick={() => window.print()}
                  className="btn btn-primary"
                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', background: '#0d5c56' }}
                >
                  <Printer size={12} />
                  <span>Print / PDF</span>
                </button>
                <button onClick={() => setViewInvoice(null)} className="modal-close" style={{ padding: '0 0.5rem' }}>×</button>
              </div>
            </div>

            <div className="modal-body invoice-print-container" style={{ padding: '2rem' }}>
              <div className="invoice-header">
                <div>
                  <h1 className="invoice-title">AURA GENERAL HOSPITAL</h1>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>100 Clinical Blvd, Medical Plaza, NY 10001</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Phone: (555) 019-2830 | billing@auraclinics.org</p>
                </div>
                <div className="invoice-metadata">
                  <h2 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--text-main)', marginBottom: '0.25rem' }}>DISCHARGE BILL</h2>
                  <p>Invoice ID: #INV-{viewInvoice.id}</p>
                  <p>Date: {new Date(viewInvoice.created_at || '').toLocaleDateString()}</p>
                </div>
              </div>

              <div className="invoice-details-grid">
                <div>
                  <p className="invoice-sec-title">PATIENT INFORMATION</p>
                  <p style={{ fontWeight: 'bold', fontSize: '0.875rem' }}>{viewInvoice.patient_details?.name}</p>
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>UID: {viewInvoice.patient_details?.patient_id} | {viewInvoice.patient_details?.age}y ({viewInvoice.patient_details?.gender})</p>
                  <p style={{ color: 'var(--text-muted)' }}>Contact: {viewInvoice.patient_details?.phone || 'N/A'}</p>
                </div>
                <div>
                  <p className="invoice-sec-title">STAY & CLINICAL DETAILS</p>
                  <p><span style={{ fontWeight: 'bold' }}>Admission:</span> {new Date(viewInvoice.patient_details?.admission_date || '').toLocaleDateString()}</p>
                  <p><span style={{ fontWeight: 'bold' }}>Discharge:</span> {viewInvoice.patient_details?.discharge_date ? new Date(viewInvoice.patient_details?.discharge_date).toLocaleDateString() : 'N/A'}</p>
                  <p><span style={{ fontWeight: 'bold' }}>Attending Doctor:</span> Dr. {viewInvoice.patient_details?.attending_doctor}</p>
                  <p><span style={{ fontWeight: 'bold' }}>Room Category:</span> {viewInvoice.patient_details?.ward_category}</p>
                </div>
              </div>

              {viewInvoice.prescription_details && (
                <div className="invoice-summary-box">
                  <p style={{ fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Doctor Visit Notes & Diagnosis Summary:</p>
                  <p style={{ fontStyle: 'italic' }}>"{viewInvoice.prescription_details.doctor_notes}"</p>
                </div>
              )}

              {/* Items list */}
              <div style={{ marginTop: '1.5rem' }}>
                <table className="table" style={{ fontSize: '0.8125rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <th style={{ padding: '0.5rem 0' }}>Service Description</th>
                      <th style={{ padding: '0.5rem 0', textAlign: 'right' }}>Total Pricing</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: '0.5rem 0' }}>Clinical Stay Room Rent Charges ({viewInvoice.patient_details?.ward_category})</td>
                      <td style={{ padding: '0.5rem 0', textAlign: 'right' }}>Included</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '0.5rem 0' }}>Physician Consultation Charges</td>
                      <td style={{ padding: '0.5rem 0', textAlign: 'right' }}>Included</td>
                    </tr>
                    {viewInvoice.prescription_details?.meds?.map((med, i) => (
                      <tr key={i}>
                        <td style={{ padding: '0.5rem 0' }}>Medication: {med.name} ({med.dosage}) - Qty: {med.qty}</td>
                        <td style={{ padding: '0.5rem 0', textAlign: 'right' }}>${(Number(med.unit_price) * med.qty).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Total calculations */}
              <div className="invoice-total-section">
                <div className="invoice-total-table">
                  <div className="invoice-total-row">
                    <span>Gross Charges subtotal:</span>
                    <span>${Number(viewInvoice.total_charges).toFixed(2)}</span>
                  </div>
                  <div className="invoice-total-row" style={{ color: 'var(--success)' }}>
                    <span>Insurance Paid ({viewInvoice.patient_details?.insurance_coverage_pct}%):</span>
                    <span>-${Number(viewInvoice.insurance_covered).toFixed(2)}</span>
                  </div>
                  <div className="invoice-total-row grand">
                    <span>Patient Responsibility:</span>
                    <span>${Number(viewInvoice.patient_due).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', marginTop: '2.5rem', paddingTop: '1.5rem', textAlign: 'center', fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                <p style={{ marginBottom: '0.25rem' }}>This is an official computer-generated medical bill. For insurance claims, please submit this with policy ID: #{viewInvoice.patient_details?.policy_number || 'N/A'}.</p>
                <p style={{ fontWeight: 'bold' }}>Thank you for choosing AURA Care Clinics.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
