/** Clinic details shared by the header, footer and pages. */
const ADDRESS =
  '66-A, CS. Rathnasapathy Street, Saibaba Colony, Kuppakonam Pudur, K K Pudur, Coimbatore, Tamil Nadu 641038';
// Searching the clinic's Google listing name pins the exact spot (the plain address lands in central Coimbatore).
const MAP_QUERY = 'COER JOEL DR.S.JOEL GODFREY BETRAM Physiotherapist, Coimbatore 641038';

export const CLINIC = {
  brand: 'COER JOEL',
  name: 'COER Joel Physiotherapy & Wellness Clinic',
  doctor: 'Dr. S. Joel Godfrey Betram',
  role: 'Physiotherapist',
  address: ADDRESS,
  phoneDisplay: '+91 78110 55555',
  phoneLink: 'tel:+917811055555',
  whatsappLink: 'https://wa.me/917811055555',
  hours: [
    { days: 'Monday – Saturday', time: '6:00 AM – 7:00 PM' },
    { days: 'Sunday', time: '6:00 AM – 2:00 PM' },
  ],
  parking: 'Free parking garage and free street parking available',
  directions: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(MAP_QUERY),
};

export const NAV_LINKS = [
  { label: 'Home', fragment: 'home' },
  { label: 'Treatments', fragment: 'treatments' },
  { label: 'Contact', fragment: 'contact' },
];

/** Logging in with this number opens the doctor dashboard instead of the patient one. */
export const DOCTOR_PHONE = '9626588126';
