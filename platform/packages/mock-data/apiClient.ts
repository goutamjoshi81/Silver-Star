// ============================================================
// SILVER STAR FACILITY MANAGEMENT - CENTRALIZED API CLIENT
// Connects frontend apps to backend PostgreSQL endpoints
// ============================================================

const getApiBase = () => {
  if (typeof window === 'undefined') return 'http://129.121.170.111:5000/api';
  if ((window as any).__API_BASE_URL__) return (window as any).__API_BASE_URL__;
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL) {
    return (import.meta as any).env.VITE_API_URL;
  }
  // When running inside native Capacitor mobile wrapper, reach public server IP
  const isCapacitor =
    typeof window !== 'undefined' &&
    ((window as any).Capacitor || window.location.protocol === 'capacitor:');
  if (isCapacitor) {
    return 'http://129.121.170.111:5000/api';
  }

  // In production VPS deployment (port 80 / 443 or default), use standard proxy path /api
  if (typeof window !== 'undefined' && (window.location.port === '' || window.location.port === '80' || window.location.port === '443')) {
    return `${window.location.origin}/api`;
  }

  // In local dev servers (e.g. Vite on port 5173), connect directly to backend on port 5000
  const host = (typeof window !== 'undefined' && window.location.hostname) || '129.121.170.111';
  return `http://${host}:5000/api`;
};

let API_BASE_URL = getApiBase();

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...options,
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: res.statusText }));
      const errorMsg = errBody.error || `Request failed with status ${res.status}`;
      const httpError = new Error(errorMsg);
      (httpError as any).status = res.status;
      (httpError as any).isHttpError = true;
      throw httpError;
    }

    return await res.json();
  } catch (err: any) {
    // If the server answered with an HTTP error status (400, 401, 403, 404, 422),
    // the server is active and explicitly rejected the credentials.
    // Do NOT loop through fallbacks as it causes a hanging spinner.
    if (err?.isHttpError || (err?.status && err.status >= 400 && err.status < 500)) {
      throw err;
    }

    // If connection completely failed (offline, network error or wrong IP), test candidate endpoints
    if (typeof window !== 'undefined') {
      const currentHost = window.location.hostname || 'localhost';
      const candidateList = [
        'http://129.121.170.111:5000/api',
        `${window.location.origin}/api`,
        `http://${currentHost}/api`,
        `http://${currentHost}:5000/api`,
        'http://192.168.1.36:5000/api',
        'http://localhost:5000/api',
        'http://127.0.0.1:5000/api',
        'http://10.0.2.2:5000/api',
      ];
      const candidates = Array.from(new Set(candidateList)).filter(b => b !== API_BASE_URL);

      for (const fallbackBase of candidates) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 1500);

          const fallbackRes = await fetch(`${fallbackBase}${endpoint}`, {
            headers: {
              'Content-Type': 'application/json',
              ...(options?.headers || {}),
            },
            signal: controller.signal,
            ...options,
          });
          clearTimeout(timeoutId);

          if (fallbackRes.ok) {
            API_BASE_URL = fallbackBase;
            return await fallbackRes.json();
          } else if (fallbackRes.status >= 400 && fallbackRes.status < 500) {
            // Server was reached on this candidate, but returned client/auth error
            API_BASE_URL = fallbackBase;
            const errBody = await fallbackRes.json().catch(() => ({ error: fallbackRes.statusText }));
            const candidateHttpError = new Error(errBody.error || `Request failed with status ${fallbackRes.status}`);
            (candidateHttpError as any).status = fallbackRes.status;
            (candidateHttpError as any).isHttpError = true;
            throw candidateHttpError;
          }
        } catch (candidateErr: any) {
          if (candidateErr?.isHttpError || (candidateErr?.status && candidateErr.status >= 400 && candidateErr.status < 500)) {
            throw candidateErr;
          }
        }
      }
    }
    console.error(`[API Error] ${endpoint}:`, err);
    throw err;
  }
}

export const api = {
  // Health
  getHealth: () => request<{ status: string; database: string }>('/health'),

  // Master Data
  getCompany: () => request<any>('/company'),
  getBranches: () => request<any[]>('/branches'),
  getDepartments: () => request<any[]>('/departments'),
  getDesignations: (departmentId?: string) =>
    request<any[]>(`/designations${departmentId ? `?departmentId=${departmentId}` : ''}`),
  getShifts: () => request<any[]>('/shifts'),

  // Auth & Users
  login: (credentials: { username?: string; email?: string; password?: string; employeeCode?: string; persona?: string; role?: string }) =>
    request<{ success: boolean; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  changePassword: (data: {
    userId?: string;
    employeeCode?: string;
    username?: string;
    email?: string;
    persona?: string;
    currentPassword: string;
    newPassword: string;
  }) =>
    request<{ success: boolean; message: string; userType?: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getUsers: () => request<any[]>('/auth/users'),
  createUser: (data: any) => request<any>('/auth/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: string, data: any) => request<any>(`/auth/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id: string) => request<any>(`/auth/users/${id}`, { method: 'DELETE' }),

  // Employees & Onboarding
  getEmployees: (params?: { departmentId?: string; status?: string; onboardingStatus?: string; search?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/employees${q ? `?${q}` : ''}`);
  },
  getEmployee: (id: string) => request<any>(`/employees/${id}`),
  createEmployee: (employeeData: any) =>
    request<any>('/employees', { method: 'POST', body: JSON.stringify(employeeData) }),
  bulkCreateEmployees: (employees: any[]) =>
    request<{ success: boolean; count: number; inserted: any[]; errors?: any[] }>('/employees/bulk', {
      method: 'POST',
      body: JSON.stringify(employees),
    }),
  updateEmployee: (id: string, employeeData: any) =>
    request<any>(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(employeeData) }),
  deleteEmployee: (id: string) => request<any>(`/employees/${id}`, { method: 'DELETE' }),

  // Clients & Sites
  getClients: () => request<any[]>('/clients'),
  createClient: (clientData: any) =>
    request<any>('/clients', { method: 'POST', body: JSON.stringify(clientData) }),
  updateClient: (id: string, clientData: any) =>
    request<any>(`/clients/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(clientData) }),
  deleteClient: (id: string) =>
    request<{ success: boolean; message: string }>(`/clients/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkCreateClients: (clients: any[]) =>
    request<{ success: boolean; count: number; inserted: any[]; errors?: any[] }>('/clients/bulk', {
      method: 'POST',
      body: JSON.stringify(clients),
    }),
  getSites: (clientId?: string, options?: { siteType?: string; isEmergency?: boolean }) => {
    const p: any = {};
    if (clientId) p.clientId = clientId;
    if (options?.siteType) p.siteType = options.siteType;
    if (options?.isEmergency !== undefined) p.isEmergency = options.isEmergency;
    const q = new URLSearchParams(p).toString();
    return request<any[]>(`/sites${q ? `?${q}` : ''}`);
  },
  createSite: (siteData: any) =>
    request<any>('/sites', { method: 'POST', body: JSON.stringify(siteData) }),
  createEmergencyGeofence: (data: {
    name: string;
    clientId: string;
    address?: string;
    latitude: number;
    longitude: number;
    geofenceRadius?: number;
    sanctionedStrength?: number;
    emergencyNotes?: string;
    validFrom?: string;
    validUntil?: string;
  }) =>
    request<any>('/sites', {
      method: 'POST',
      body: JSON.stringify({ ...data, isEmergency: true, siteType: 'Emergency' }),
    }),
  getDeployedStaff: (siteId: string) =>
    request<any[]>(`/sites/${siteId}/deployed-staff`),
  updateSiteStrength: (siteId: string, sanctionedStrength: number) =>
    request<{ success: boolean; id: string; name: string; clientId: string; sanctionedStrength: number }>(
      `/sites/${siteId}/sanctioned-strength`,
      { method: 'PUT', body: JSON.stringify({ sanctionedStrength }) }
    ),
  updateGeofence: (siteId: string, data: { latitude: number; longitude: number; geofenceRadius: number; siteType?: string; isEmergency?: boolean; emergencyNotes?: string; validUntil?: string }) =>
    request<any>(`/sites/${siteId}/geofence`, { method: 'PUT', body: JSON.stringify(data) }),

  // Staff Deployments
  getDeployments: (params?: { siteId?: string; clientId?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/deployments${q ? `?${q}` : ''}`);
  },
  createDeployment: (data: { siteId: string; clientId: string; employeeId: string; shiftId?: string; startDate?: string; deployedBy?: string }) =>
    request<any>('/deployments', { method: 'POST', body: JSON.stringify(data) }),
  relieveDeployment: (id: string) => request<any>(`/deployments/${id}`, { method: 'DELETE' }),
  relieveEmployeeDeployment: (data: { employeeId: string; siteId?: string }) =>
    request<{ success: boolean; employeeId: string; employeeName: string; message: string }>('/deployments/relieve', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  uploadStaffExcel: (data: { clientId: string; siteId: string; officerId?: string; staff: any[] }) =>
    request<{ success: boolean; count: number; siteId: string; siteName: string; clientId: string; clientName: string; officerId?: string; staff: any[]; message: string }>(
      '/deployments/bulk-excel',
      { method: 'POST', body: JSON.stringify(data) }
    ),
  assignClientToOfficer: (data: { officerId: string; clientId: string; siteId: string; shift?: string; notes?: string }) =>
    request<{ success: boolean; message: string; officerId: string; siteId: string; clientId: string }>(
      '/deployments/assign-officer',
      { method: 'POST', body: JSON.stringify(data) }
    ),
  getDeploymentPhotoEvidence: (params?: { clientId?: string; siteId?: string; date?: string; officerId?: string; search?: string; photoStatus?: string; approvedOnly?: boolean }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) cleanParams[k] = String(v);
      });
    }
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/deployments/photo-evidence${q ? `?${q}` : ''}`);
  },
  approveDeploymentPhotoEvidence: (id: string, data: { status: 'Approved' | 'Rejected' | 'Pending'; approvedBy?: string; rejectionReason?: string }) =>
    request<{ success: boolean; id: string; photoApprovalStatus: string; photoApprovedBy?: string; photoApprovedAt?: string; photoRejectionReason?: string }>(
      `/deployments/photo-evidence/${encodeURIComponent(id)}/approval`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  uploadDeploymentPhotoEvidence: (data: {
    siteId: string;
    clientId?: string;
    officerId?: string;
    photoUrl: string;
    shift?: string;
    notes?: string;
    staffRecords?: any[];
    totalPresent?: number;
    totalAbsent?: number;
    totalSanctioned?: number;
    date?: string;
  }) =>
    request<{ success: boolean; id: string; message: string; audit: any }>('/deployments/photo-evidence', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Attendance & GPS
  getAttendance: (params?: { date?: string; startDate?: string; endDate?: string; employeeId?: string; siteId?: string; clientId?: string; search?: string; sortBy?: string; order?: string; includeDeployed?: string; approvedOnly?: boolean }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) cleanParams[k] = String(v);
      });
    }
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/attendance${q ? `?${q}` : ''}`);
  },
  approveAttendancePhoto: (id: string, data: { status: 'Approved' | 'Rejected' | 'Pending'; approvedBy?: string; rejectionReason?: string }) =>
    request<{ success: boolean; id: string; photoApprovalStatus: string; photoApprovedBy?: string; photoApprovedAt?: string }>(
      `/attendance/${encodeURIComponent(id)}/photo-approval`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  getTodayAttendance: (employeeId: string) =>
    request<{ hasPunchedIn: boolean; hasPunchedOut: boolean; punchIn: string | null; punchOut: string | null; date: string; status?: string; gpsVerified?: boolean; siteName?: string; record?: any }>(
      `/attendance/today/${encodeURIComponent(employeeId)}`
    ),
  punchAttendance: (data: {
    employeeId?: string;
    employeeCode?: string;
    siteId?: string;
    latitude?: number;
    longitude?: number;
    punchType?: 'IN' | 'OUT';
    accuracy?: number;
    selfieUrl?: string;
  }) =>
    request<{
      success: boolean;
      action?: string;
      time?: string;
      gpsVerified: boolean;
      distanceMeters?: number;
      geofenceRadius?: number;
      siteName?: string;
      record: any;
    }>('/attendance/punch', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Field Officer Site Muster & Frontline Roll-Call
  submitFieldMuster: (data: {
    officerId: string;
    siteId: string;
    shift?: string;
    latitude?: number;
    longitude?: number;
    musterPhotoUrl: string;
    staffStatuses: Array<{ employeeId: string; status: 'Present' | 'Absent' | 'Late' | 'Reliever'; notes?: string }>;
    notes?: string;
  }) =>
    request<{
      success: boolean;
      auditId: string;
      siteName: string;
      date: string;
      time: string;
      totalSanctioned: number;
      totalPresent: number;
      totalAbsent: number;
      isGeofenceVerified: boolean;
      distanceMeters?: number;
      audit: any;
    }>('/attendance/field-muster', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getFieldMusterAudits: (params?: { siteId?: string; date?: string; officerId?: string; photoStatus?: string; approvedOnly?: boolean }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) cleanParams[k] = String(v);
      });
    }
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/attendance/field-muster${q ? `?${q}` : ''}`);
  },
  approveFieldMusterPhoto: (id: string, data: { status: 'Approved' | 'Rejected' | 'Pending'; approvedBy?: string; rejectionReason?: string }) =>
    request<{ success: boolean; id: string; photoApprovalStatus: string }>(
      `/attendance/field-muster/${encodeURIComponent(id)}/photo-approval`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),

  // Night Patrolling & Checkpoint Inspection with Photo
  getPatrolLogs: (params?: { siteId?: string; officerId?: string; date?: string; status?: string; photoStatus?: string; approvedOnly?: boolean }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) cleanParams[k] = String(v);
      });
    }
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/patrols${q ? `?${q}` : ''}`);
  },
  approvePatrolPhoto: (id: string, data: { status: 'Approved' | 'Rejected' | 'Pending'; approvedBy?: string; rejectionReason?: string }) =>
    request<{ success: boolean; id: string; photoApprovalStatus: string }>(
      `/patrols/${encodeURIComponent(id)}/photo-approval`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  submitPatrolLog: (data: {
    officerId: string;
    siteId?: string;
    checkpointName: string;
    patrolShift?: string;
    status?: string;
    latitude?: number;
    longitude?: number;
    photoUrl: string;
    notes?: string;
  }) =>
    request<{
      success: boolean;
      id: string;
      siteName: string;
      isGeofenceVerified: boolean;
      distanceMeters?: number;
      patrolLog: any;
    }>('/patrols', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getPatrolCheckpoints: () => request<any[]>('/patrols/checkpoints'),
  getPatrolAssignments: (params?: { officerId?: string; date?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/patrols/assignments${q ? `?${q}` : ''}`);
  },
  createPatrolAssignment: (data: {
    officerId: string;
    clientId?: string;
    siteId?: string;
    locationType?: 'client' | 'custom';
    locationName: string;
    address: string;
    latitude?: number;
    longitude?: number;
    geofenceRadius?: number;
    checkpointName: string;
    shift?: string;
    instructions?: string;
  }) =>
    request<{ success: boolean; message: string; assignment: any }>('/patrols/assignments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getOfficerDuties: (officerId: string) =>
    request<{
      officerId: string;
      officerName: string;
      officerCode: string;
      assignedClients: any[];
      assignedPatrols: any[];
      totalDutiesCount: number;
    }>(`/attendance/officer-duties/${encodeURIComponent(officerId)}`),

  // Employee Documents & Review
  getDocuments: (params?: { status?: string; employeeId?: string; documentType?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/documents${q ? `?${q}` : ''}`);
  },
  uploadDocument: (data: { employeeId: string; documentType: string; fileName: string; fileUrl?: string }) =>
    request<any>('/documents', { method: 'POST', body: JSON.stringify(data) }),
  reviewDocument: (id: string, status: 'Approved' | 'Rejected', reason?: string) =>
    request<any>(`/documents/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason: reason }),
    }),

  // Billing & GST Invoices
  getContracts: (params?: { clientId?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/billing/contracts${q ? `?${q}` : ''}`);
  },
  createContract: (data: any) => request<any>('/billing/contracts', { method: 'POST', body: JSON.stringify(data) }),
  getInvoices: (params?: { clientId?: string; status?: string; billType?: string; search?: string }) => {
    const cleanParams: any = {};
    if (params?.clientId) cleanParams.clientId = params.clientId;
    if (params?.status) cleanParams.status = params.status;
    if (params?.billType) cleanParams.billType = params.billType;
    if (params?.search) cleanParams.search = params.search;
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/billing/invoices${q ? `?${q}` : ''}`);
  },
  createInvoice: (data: {
    clientId: string;
    contractId?: string;
    invoiceNumber?: string;
    invoiceDate?: string;
    dueDate?: string;
    billingPeriodStart?: string;
    billingPeriodEnd?: string;
    billingMonth?: string;
    billType?: 'Manual Upload' | 'Quick Bill' | 'Generated';
    fileName?: string;
    notes?: string;
    subtotal: number;
    totalAmount?: number;
    includeGst?: boolean;
    gstRate?: number;
    isInterstate?: boolean;
    gstBillFileUrl?: string;
    status?: 'Pending' | 'Paid';
    paidAmount?: number;
    paymentDate?: string;
    paymentMode?: string;
    paymentReference?: string;
    createdBy?: string;
    reminderEnabled?: boolean;
    reminderFrequency?: string;
  }) => request<any>('/billing/invoices', { method: 'POST', body: JSON.stringify(data) }),
  confirmInvoicePayment: (
    id: string,
    data: {
      paidAmount?: number;
      paymentDate?: string;
      paymentMode?: string;
      paymentReference?: string;
      notes?: string;
      markAsPaid?: boolean;
    }
  ) =>
    request<{ success: boolean; message: string; invoice: any }>(`/billing/invoices/${encodeURIComponent(id)}/confirm-payment`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateInvoiceReminder: (id: string, data: { reminderEnabled?: boolean; reminderFrequency?: string }) =>
    request<{ success: boolean; invoice: any }>(`/billing/invoices/${encodeURIComponent(id)}/reminder`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  sendInvoicePaymentReminder: (id: string) =>
    request<{ success: boolean; sentCount: number; message: string; invoice: any }>(
      `/billing/invoices/${encodeURIComponent(id)}/send-reminder`,
      { method: 'POST' }
    ),
  sendAllPaymentReminders: (clientId?: string) =>
    request<{ success: boolean; sentCount: number; message: string }>('/billing/send-payment-reminders', {
      method: 'POST',
      body: JSON.stringify({ clientId }),
    }),
  deleteInvoice: (id: string) =>
    request<{ success: boolean }>(`/billing/invoices/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Daily Work Reports & Incidents
  getDailyReports: (params?: { date?: string; startDate?: string; endDate?: string; siteId?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/reports/daily${q ? `?${q}` : ''}`);
  },
  createDailyReport: (data: any) => request<any>('/reports/daily', { method: 'POST', body: JSON.stringify(data) }),
  getIncidents: (params?: { siteId?: string; status?: string; priority?: string; category?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/reports/incidents${q ? `?${q}` : ''}`);
  },
  createIncident: (data: any) => request<any>('/reports/incidents', { method: 'POST', body: JSON.stringify(data) }),
  updateIncident: (id: string, data: { status?: string; priority?: string; description?: string }) =>
    request<any>(`/reports/incidents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Dashboard KPIs & Notifications
  getKpis: () => request<any>('/dashboard/kpis'),

  // Services Management (Public Website & Super Admin)
  getServices: (params?: { category?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/services${q ? `?${q}` : ''}`);
  },
  getService: (idOrSlug: string) => request<any>(`/services/${encodeURIComponent(idOrSlug)}`),
  createService: (data: any) =>
    request<any>('/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id: string, data: any) =>
    request<any>(`/services/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteService: (id: string) =>
    request<any>(`/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Team Management (Public Website & Super Admin)
  getTeam: (params?: { department?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/team${q ? `?${q}` : ''}`);
  },
  createTeamMember: (data: any) =>
    request<any>('/team', { method: 'POST', body: JSON.stringify(data) }),
  updateTeamMember: (id: string, data: any) =>
    request<any>(`/team/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTeamMember: (id: string) =>
    request<any>(`/team/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Website Clientele & Showcase
  getWebsiteClientele: (params?: { category?: string; featured?: boolean }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/website/clientele${q ? `?${q}` : ''}`);
  },
  createWebsiteClientele: (data: any) =>
    request<any>('/website/clientele', { method: 'POST', body: JSON.stringify(data) }),
  deleteWebsiteClientele: (id: string) =>
    request<any>(`/website/clientele/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Contact & Free Quote Inquiries
  submitContactInquiry: (data: {
    name: string;
    email?: string;
    phone: string;
    serviceId?: string;
    serviceName?: string;
    companyName?: string;
    city?: string;
    message?: string;
  }) => request<any>('/website/inquiries', { method: 'POST', body: JSON.stringify(data) }),
  getContactInquiries: (status?: string) =>
    request<any[]>(`/website/inquiries${status ? `?status=${status}` : ''}`),
  updateInquiryStatus: (id: string, status: string, notes?: string) =>
    request<any>(`/website/inquiries/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, notes }),
    }),
  getNotifications: (params?: string | { role?: string; recipientId?: string; recipientType?: string; category?: string; unreadOnly?: boolean; limit?: number }) => {
    if (!params) return request<any[]>('/notifications');
    if (typeof params === 'string') return request<any[]>(`/notifications?role=${encodeURIComponent(params)}`);
    const cleanParams: Record<string, string> = {};
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) cleanParams[k] = String(v);
    });
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/notifications${q ? `?${q}` : ''}`);
  },
  markNotificationRead: (id: string, read = true) =>
    request<{ success: boolean; notification: any }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      body: JSON.stringify({ read }),
    }),
  markAllNotificationsRead: (params?: { recipientId?: string; recipientType?: string }) =>
    request<{ success: boolean }>('/notifications/mark-all-read', {
      method: 'POST',
      body: JSON.stringify(params || {}),
    }),
  broadcastNotification: (data: {
    targetScope: 'all' | 'all_employees' | 'all_clients' | 'employee' | 'client' | 'operations';
    recipientId?: string;
    title: string;
    message: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    category?: string;
    actionTab?: string;
  }) =>
    request<{ success: boolean; sentCount: number; message: string }>('/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Employee Tasks & Automated Task Reminders
  getEmployeeTasks: (params?: { employeeId?: string; status?: string }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) cleanParams[k] = String(v);
      });
    }
    const q = new URLSearchParams(cleanParams).toString();
    return request<any[]>(`/notifications/tasks${q ? `?${q}` : ''}`);
  },
  createEmployeeTask: (data: {
    assignTo?: 'single' | 'all_employees' | 'field_officers';
    employeeId?: string;
    title: string;
    description?: string;
    clientId?: string;
    siteId?: string;
    priority?: 'High' | 'Medium' | 'Low';
    dueDate?: string;
    dueTime?: string;
    reminderFrequency?: string;
    assignedBy?: string;
  }) =>
    request<{ success: boolean; count: number; message: string; tasks: any[] }>('/notifications/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEmployeeTask: (id: string, data: any) =>
    request<{ success: boolean; task: any }>(`/notifications/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteEmployeeTask: (id: string) =>
    request<{ success: boolean }>(`/notifications/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  sendEmployeeTaskReminders: (employeeId?: string) =>
    request<{ success: boolean; sentCount: number; message: string }>('/notifications/tasks/send-reminders', {
      method: 'POST',
      body: JSON.stringify({ employeeId }),
    }),

  // Field Officers & Site Appointments
  getFieldOfficers: () => request<any[]>('/field-officers'),
  createFieldOfficer: (data: {
    name: string;
    phone: string;
    email?: string;
    employeeCode?: string;
    bloodGroup?: string;
    gender?: string;
    address?: string;
  }) => request<any>('/field-officers', { method: 'POST', body: JSON.stringify(data) }),
  getFieldOfficerAppointments: (params?: { officerId?: string; clientId?: string; siteId?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any[]>(`/field-officers/appointments${q ? `?${q}` : ''}`);
  },
  appointFieldOfficer: (data: {
    officerId: string;
    clientId: string;
    siteId: string;
    visitFrequency?: string;
    shift?: string;
    notes?: string;
    status?: string;
  }) => request<any>('/field-officers/appoint', { method: 'POST', body: JSON.stringify(data) }),
  updateFieldOfficerAppointment: (id: string, data: any) =>
    request<any>(`/field-officers/appointments/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFieldOfficerAppointment: (id: string) =>
    request<any>(`/field-officers/appointments/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Grant / Revoke Field Officer Mobile & Application Access
  grantFieldOfficerAccess: (
    employeeId: string,
    data?: {
      username?: string;
      email?: string;
      password?: string;
      role?: string;
      updateDesignation?: boolean;
    }
  ) =>
    request<{
      success: boolean;
      message: string;
      credentials: {
        employeeId: string;
        employeeCode: string;
        name: string;
        loginIdentifier: string;
        loginEmail: string;
        role: string;
        status: string;
        defaultPassword?: string;
      };
    }>(`/employees/${encodeURIComponent(employeeId)}/grant-field-officer`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),
  revokeFieldOfficerAccess: (employeeId: string) =>
    request<{ success: boolean; message: string }>(`/employees/${encodeURIComponent(employeeId)}/revoke-field-officer`, {
      method: 'POST',
    }),

  // Reverse Geocoding (Lat/Lng -> Human-readable address via Google Maps if key set, else OSM Nominatim)
  reverseGeocode: (lat: number, lng: number) =>
    request<{ address: string | null; shortAddress?: string | null; displayName?: string | null; source?: string }>(
      `/geocode/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
    ),
};

