import type { IconName } from './icon';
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
  /** Degree shown next to his name in the About section; hidden while empty. TODO: fill in when the client sends it. */
  degree: '',
  /** His waist-up portrait (background removed) in the About section, public/images. */
  photo: 'images/dr-joel-half.webp',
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

export const NAV_LINKS: { label: string; fragment: string; icon: IconName }[] = [
  { label: 'Home', fragment: 'home', icon: 'home' },
  { label: 'About', fragment: 'about', icon: 'user' },
  { label: 'Contact', fragment: 'contact', icon: 'phone' },
];

import doctorNumbersFile from '../../../doctor-numbers.txt';

/**
 * Logging in with any of these numbers opens the doctor dashboard instead of the patient one.
 * The list lives in doctor-numbers.txt at the project root: one number per line, # for notes.
 */
export const DOCTOR_PHONES: readonly string[] = doctorNumbersFile
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => line.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))
  .filter((phone) => /^[6-9]\d{9}$/.test(phone));
