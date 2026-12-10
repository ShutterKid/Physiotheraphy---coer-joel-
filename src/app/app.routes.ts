import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/auth';
import { Home } from './pages/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'COER Joel | Physiotherapy & Wellness Clinic' },
  // "Make an Appointment" buttons → login (or straight to the dashboard if already logged in).
  { path: 'book-appointment', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
    title: 'Login | COER Joel',
  },
  {
    path: 'patient',
    canActivate: [roleGuard('patient')],
    loadComponent: () => import('./pages/patient/patient-dashboard').then((m) => m.PatientDashboard),
    title: 'My Dashboard | COER Joel',
  },
  {
    path: 'doctor',
    canActivate: [roleGuard('doctor')],
    loadComponent: () => import('./pages/doctor/doctor-dashboard').then((m) => m.DoctorDashboard),
    title: 'Doctor Dashboard | COER Joel',
  },
  { path: '**', redirectTo: '' },
];
