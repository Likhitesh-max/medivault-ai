window.DUMMY_HEALTH_DATA = {
  profile: {
    name: "Alex Morgan",
    age: 34,
    dob: "1992-05-14",
    bloodType: "O+",
    height: "176 cm",
    weight: "74 kg",
    bmi: "23.9",
    allergies: ["Penicillin", "Sulfa drugs"],
    emergencyContact: "Jordan Morgan (+1 555-019-4821)"
  },
  records: [
    {
      id: "rec-101",
      title: "Annual Preventive Physical Exam",
      category: "Consultation",
      date: "2026-11-18",
      doctor: "Dr. Sarah Chen",
      facility: "CityCare Primary Clinic",
      summary: "Overall health stable. Blood pressure 122/78 mmHg, resting HR 68 bpm. Recommended continuing Vitamin D3 supplementation through winter and maintaining 150 min/week cardio.",
      tags: ["annual-exam", "preventive", "vitals-ok"]
    },
    {
      id: "rec-102",
      title: "Comprehensive Metabolic & Lipid Panel",
      category: "Lab Report",
      date: "2026-11-12",
      doctor: "Dr. Sarah Chen",
      facility: "Quest Diagnostics Metro",
      summary: "Fasting glucose 94 mg/dL (normal). HbA1c 5.3% (normal). LDL Cholesterol slightly elevated at 134 mg/dL (optimal < 100). Vitamin D 25-OH borderline low at 26 ng/mL.",
      tags: ["blood-work", "cholesterol", "vitamin-d"]
    },
    {
      id: "rec-103",
      title: "Vitamin D3 + Rosuvastatin Low-Dose Rx",
      category: "Prescription",
      date: "2026-11-15",
      doctor: "Dr. Sarah Chen",
      facility: "CityCare Primary Clinic",
      summary: "Prescribed Vitamin D3 2000 IU daily for borderline low levels and dietary fiber/omega-3 optimization. Follow-up lipid recheck in 3 months.",
      tags: ["prescription", "supplements", "lipids"]
    },
    {
      id: "rec-104",
      title: "Seasonal Influenza & COVID-19 Booster",
      category: "Vaccination",
      date: "2026-10-04",
      doctor: "Nurse Practitioner Liam Patel",
      facility: "Walgreens Health Corner",
      summary: "Administered quadrivalent flu shot (left deltoid) and updated COVID-19 booster (right deltoid). No immediate adverse reactions.",
      tags: ["immunization", "flu", "preventive"]
    },
    {
      id: "rec-105",
      title: "Left Knee Sports Strain MRI",
      category: "Imaging",
      date: "2026-08-22",
      doctor: "Dr. Marcus Vance",
      facility: "Metro Orthopedic Imaging",
      summary: "Mild Grade 1 MCL sprain following recreational running. No meniscal tear or ACL disruption. Advised 3 weeks of physical therapy and gradual return to running.",
      tags: ["orthopedics", "mri", "knee"]
    },
    {
      id: "rec-106",
      title: "Dermatology Annual Skin Check",
      category: "Consultation",
      date: "2026-06-10",
      doctor: "Dr. Priya Nair",
      facility: "ClearSkin Dermatology",
      summary: "Full-body mole mapping completed. All nevi benign; advised daily broad-spectrum SPF 30+ sunscreen.",
      tags: ["dermatology", "routine"]
    }
  ],
  medications: [
    {
      id: "med-1",
      name: "Vitamin D3",
      dosage: "2000 IU",
      frequency: "Once daily (Morning)",
      prescriber: "Dr. Sarah Chen",
      purpose: "Bone health & Vitamin D insufficiency",
      active: true,
      takenToday: true
    },
    {
      id: "med-2",
      name: "Omega-3 Fish Oil",
      dosage: "1000 mg",
      frequency: "Once daily (With dinner)",
      prescriber: "Dr. Sarah Chen",
      purpose: "Triglyceride & cardiovascular support",
      active: true,
      takenToday: false
    },
    {
      id: "med-3",
      name: "Cetirizine",
      dosage: "10 mg",
      frequency: "As needed (Seasonal)",
      prescriber: "OTC / Dr. Chen",
      purpose: "Seasonal allergic rhinitis",
      active: true,
      takenToday: false
    }
  ],
  vitalsHistory: [
    { date: "2026-06", sys: 124, dia: 80, hr: 72, glucose: 96 },
    { date: "2026-07", sys: 121, dia: 78, hr: 70, glucose: 93 },
    { date: "2026-08", sys: 126, dia: 82, hr: 74, glucose: 98 },
    { date: "2026-09", sys: 120, dia: 77, hr: 69, glucose: 92 },
    { date: "2026-10", sys: 119, dia: 76, hr: 67, glucose: 95 },
    { date: "2026-11", sys: 122, dia: 78, hr: 68, glucose: 94 }
  ],
  labs: [
    { name: "Fasting Blood Glucose", result: "94 mg/dL", range: "70 – 99 mg/dL", date: "2026-11-12", status: "Normal" },
    { name: "HbA1c", result: "5.3 %", range: "4.0 – 5.6 %", date: "2026-11-12", status: "Normal" },
    { name: "Total Cholesterol", result: "208 mg/dL", range: "< 200 mg/dL", date: "2026-11-12", status: "Borderline" },
    { name: "LDL Cholesterol", result: "134 mg/dL", range: "< 100 mg/dL", date: "2026-11-12", status: "High" },
    { name: "HDL Cholesterol", result: "56 mg/dL", range: "> 40 mg/dL", date: "2026-11-12", status: "Normal" },
    { name: "Vitamin D (25-OH)", result: "26 ng/mL", range: "30 – 100 ng/mL", date: "2026-11-12", status: "Borderline" },
    { name: "TSH (Thyroid)", result: "1.85 mIU/L", range: "0.4 – 4.0 mIU/L", date: "2026-11-12", status: "Normal" }
  ],
  appointments: [
    {
      id: "appt-1",
      title: "Lipid Panel Follow-Up",
      doctor: "Dr. Sarah Chen",
      date: "2027-02-12",
      time: "09:30",
      location: "CityCare Primary Clinic",
      status: "Upcoming"
    },
    {
      id: "appt-2",
      title: "Semi-Annual Dental Cleaning",
      doctor: "Dr. Elena Gomez",
      date: "2026-12-22",
      time: "14:00",
      location: "BrightSmile Dental, Suite 204",
      status: "Upcoming"
    },
    {
      id: "appt-3",
      title: "Annual Preventive Physical",
      doctor: "Dr. Sarah Chen",
      date: "2026-11-18",
      time: "10:15",
      location: "CityCare Primary Clinic",
      status: "Completed"
    }
  ]
};
