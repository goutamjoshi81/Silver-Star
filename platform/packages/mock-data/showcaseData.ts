// Unified Silver Star Company Showcase Data (Single Source of Truth)
// Used across Mobile Apps (Android/iOS/Web portals) and Public Website landing flows.

export interface ShowcaseProjectItem {
  id: string;
  title: string;
  sector: string;
  summary: string;
  deliverables: string[];
  imageUrl?: string;
}

export interface ShowcaseClientHighlight {
  id: string;
  name: string;
  category: string;
  logoUrl?: string;
}

export const SHOWCASE_STATS = [
  { value: 'Since 2012', label: 'Trusted Heritage', sub: '10+ Years Excellence' },
  { value: '6,149+', label: 'Active Workforce', sub: 'Guards & Technicians' },
  { value: '560+', label: 'Client Sites', sub: 'Pan-India Deployment' },
  { value: '3,507+', label: 'Corporate Accounts', sub: '99.8% SLA Track Record' },
];

export const SHOWCASE_ABOUT = {
  tagline: 'Your True Business Partners · Since 2012',
  headline: 'Empowering Facilities With Excellence & Precision',
  title: 'Silver Star Facility Management Pvt. Ltd.',
  description:
    'Headquartered in Bengaluru (Electronic City Phase II) with regional operations across Delhi NCR, Hyderabad, and Chennai, Silver Star delivers PSARA-licensed physical security, integrated facility management, MEP engineering, and mechanized housekeeping.',
  pillars: [
    'PSARA Licensed & 100% PF / ESI Statutory Compliance',
    'ISO 9001:2015 Quality & Emergency Quick-Response Teams',
    'GPS-Geofenced Digital Attendance & Night Patrol Audits',
    '24/7 Operations Command Desk & Trained Frontline Staff',
  ],
};

export const SHOWCASE_PROJECTS: ShowcaseProjectItem[] = [
  {
    id: 'proj-it',
    title: 'IT Campuses & Technology Parks',
    sector: 'Enterprise Security & IFM',
    summary:
      '24/7 visitor access control, smart BMS coordination, lobby reception marshals, and mechanized corporate housekeeping across multi-tower campuses.',
    deliverables: ['Access Control & CCTV Command', 'Corporate Housekeeping', 'MEP & HVAC Preventative Ops'],
    imageUrl: 'https://silverstarindia.net/wp-content/uploads/2024/09/1.jpg',
  },
  {
    id: 'proj-health',
    title: 'Multi-Specialty Hospitals & Healthcare',
    sector: 'Clinical Sanitization & Safety',
    summary:
      'OT/ICU sterile bio-sanitization protocols, biomedical waste compliance, emergency room crowd marshaling, and patient-courtesy front desk teams.',
    deliverables: ['OT / ICU Sterile Sanitization', 'ER & Visitor Escort Security', '24/7 Shift Supervision'],
    imageUrl: 'https://silverstarindia.net/wp-content/uploads/2024/09/2.jpg',
  },
  {
    id: 'proj-mfg',
    title: 'Manufacturing Plants & Industrial Estates',
    sector: 'Perimeter & Material Gate Control',
    summary:
      'Material inward/outward gate register governance, weighbridge security, fire-watch patrols, PPE compliance audits, and high-bay floor cleaning.',
    deliverables: ['Material & Weighbridge Audits', 'Perimeter Night Patrolling', 'Fire Drill Readiness'],
  },
  {
    id: 'proj-comm',
    title: 'Commercial Complexes & Logistics Hubs',
    sector: 'Townships, Malls & Warehousing',
    summary:
      'Fleet dock management, automated boom-barrier traffic regulation, parking facility marshaling, and high-footfall deep cleaning operations.',
    deliverables: ['Loading Dock & Fleet Logs', 'Traffic & Boom Barrier Ops', 'Facade & Floor Maintenance'],
  },
];

export const SHOWCASE_FALLBACK_CLIENTS: ShowcaseClientHighlight[] = [
  { id: 'fc-1', name: 'Enterprise IT & Tech Campuses', category: 'IT / ITES' },
  { id: 'fc-2', name: 'Multi-Specialty Hospital Networks', category: 'Healthcare' },
  { id: 'fc-3', name: 'Automotive & Aerospace Plants', category: 'Manufacturing' },
  { id: 'fc-4', name: 'Smart Residential Townships', category: 'Real Estate' },
  { id: 'fc-5', name: 'Pan-India Warehousing & Parks', category: 'Logistics' },
  { id: 'fc-6', name: 'Commercial Business Hubs', category: 'Corporate' },
];

export const SHOWCASE_CONTACT = {
  hqName: 'Bangalore Corporate HQ',
  address:
    'ARR Building, 1st Floor, Towards Tech Mahindra Road, Electronic City Phase II, Bengaluru, Karnataka – 560100',
  phones: ['+91 08050000524', '+91 9945449802'],
  email: 'info@silverstarindia.net',
  regionalOffices: [
    'Bengaluru (Corporate HQ)',
    'Noida / Delhi NCR',
    'Hyderabad Regional Desk',
    'Chennai Regional Desk',
  ],
  serviceOptions: [
    'Integrated Facilities Management',
    'PSARA Manned Security Guarding',
    'Mechanized Housekeeping & Sanitization',
    'MEP & Electro-Mechanical Maintenance',
    'Industrial & Warehouse Patrol',
  ],
};

export type PortalDestination = 'field' | 'client' | 'ops' | 'hr' | 'super-admin';

/** Resolves direct portal login URL cleanly for both local Vite dev servers and production subpath hosting. */
export function getPortalUrl(portal: PortalDestination): string {
  const isBrowser = typeof window !== 'undefined';
  const host = isBrowser ? window.location.hostname : 'localhost';
  const port = isBrowser ? window.location.port : '';
  const isDevPort = ['5172', '5173', '5174', '5175', '5176', '5177'].includes(port);

  switch (portal) {
    case 'field':
      return isDevPort ? `http://${host}:5177/?login=field` : '/field-officer?login=field';
    case 'client':
      return isDevPort ? `http://${host}:5176/?login=client` : '/client-portal?login=client';
    case 'ops':
      return isDevPort ? `http://${host}:5175` : '/ops-admin';
    case 'hr':
      return isDevPort ? `http://${host}:5174` : '/hr-admin';
    case 'super-admin':
      return isDevPort ? `http://${host}:5173` : '/super-admin';
  }
}
