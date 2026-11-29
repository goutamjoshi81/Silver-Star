import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# Brand Colors (Silver Star Enterprise)
NAVY_HEADER = "1A2B79"       # Deep Navy
NAVY_ACCENT = "202B75"       # Core Brand Navy
CYAN_ACCENT = "0EA5E9"       # Sky/Cyan Accent
ICE_BLUE = "F0F9FF"          # Light Ice Blue
BANNER_BG = "E0F2FE"         # Notice Blue
TEXT_NAVY = "0F172A"         # Slate 900
TEXT_MUTED = "475569"        # Slate 600
TEXT_WHITE = "FFFFFF"        # Pure White
BORDER_COLOR = "CBD5E1"      # Slate 300
BORDER_LIGHT = "E2E8F0"      # Slate 200
ZEBRA_BG = "F8FAFC"          # Slate 50
REQUIRED_BG = "FEF2F2"       # Soft Red
REQUIRED_TEXT = "991B1B"     # Dark Red
OPTIONAL_BG = "F1F5F9"       # Soft Gray
OPTIONAL_TEXT = "475569"     # Dark Gray

thin_border = Border(
    left=Side(style='thin', color=BORDER_COLOR),
    right=Side(style='thin', color=BORDER_COLOR),
    top=Side(style='thin', color=BORDER_COLOR),
    bottom=Side(style='thin', color=BORDER_COLOR)
)

light_border = Border(
    left=Side(style='thin', color=BORDER_LIGHT),
    right=Side(style='thin', color=BORDER_LIGHT),
    top=Side(style='thin', color=BORDER_LIGHT),
    bottom=Side(style='thin', color=BORDER_LIGHT)
)

header_border = Border(
    left=Side(style='thin', color="334155"),
    right=Side(style='thin', color="334155"),
    top=Side(style='thin', color="334155"),
    bottom=Side(style='medium', color=CYAN_ACCENT)
)

def create_client_template(output_path):
    wb = openpyxl.Workbook()
    
    # -------------------------------------------------------------
    # Sheet 1: Client Upload Template
    # -------------------------------------------------------------
    ws = wb.active
    ws.title = "Client Upload Template"
    ws.views.sheetView[0].showGridLines = True
    
    # Row 1: Company Brand Title Banner
    ws.merge_cells("A1:J1")
    cell_title = ws["A1"]
    cell_title.value = "SILVER STAR FACILITY MANAGEMENT PVT. LTD. — CLIENT IMPORT TEMPLATE"
    cell_title.font = Font(name="Segoe UI", size=13, bold=True, color=TEXT_WHITE)
    cell_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell_title.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 36
    
    # Row 2: Sub-banner / Quick Instructions
    ws.merge_cells("A2:J2")
    cell_notice = ws["A2"]
    cell_notice.value = "📌 INSTRUCTIONS: 1. Fields with (*) are MANDATORY.  2. Enter dates as YYYY-MM-DD.  3. Separate multiple services with semicolons (;).  4. Refer to 'Guidelines & Validation' tab for assistance."
    cell_notice.font = Font(name="Segoe UI", size=9.5, italic=True, bold=True, color="0369A1")
    cell_notice.fill = PatternFill(start_color=BANNER_BG, end_color=BANNER_BG, fill_type="solid")
    cell_notice.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 24

    # Row 3: Blank separator
    ws.row_dimensions[3].height = 8

    # Row 4: Column Headers
    headers = [
        "Company Name *",
        "Contact Person *",
        "Email Address *",
        "Phone Number *",
        "Facility Address",
        "Monthly Billing (INR) *",
        "Services Provided",
        "Contract Start Date",
        "Contract End Date",
        "Account Status"
    ]
    
    ws.row_dimensions[4].height = 30
    for col_idx, h_text in enumerate(headers, 1):
        cell = ws.cell(row=4, column=col_idx, value=h_text)
        cell.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        cell.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = header_border

    # Sample Data Rows
    sample_rows = [
        [
            "Infosys Campus Electronic City",
            "Rajesh Kumar",
            "operations@infosys-ecity.com",
            "+91 98860 12345",
            "Electronic City Phase 1, Bangalore - 560100",
            450000,
            "Security Services; Housekeeping",
            "2026-01-01",
            "2027-12-31",
            "Active"
        ],
        [
            "Wipro Sarjapur Facility",
            "Priya Sharma",
            "admin@wipro-campus.com",
            "+91 99001 54321",
            "Doddakannelli, Sarjapur Road, Bangalore - 560035",
            320000,
            "Security Services; Electro-Mechanical",
            "2026-02-15",
            "2027-02-14",
            "Active"
        ],
        [
            "Prestige Tech Cloud",
            "Anil Deshmukh",
            "facility@prestigegroup.com",
            "+91 98450 98765",
            "Hebbal Outer Ring Road, Bangalore - 560045",
            280000,
            "Housekeeping; Horticulture",
            "2026-03-01",
            "2027-02-28",
            "Active"
        ]
    ]

    for row_idx, row_data in enumerate(sample_rows, 5):
        ws.row_dimensions[row_idx].height = 22
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(row_data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=val)
            cell.font = Font(name="Segoe UI", size=10, color=TEXT_NAVY)
            cell.fill = row_fill
            cell.border = light_border
            
            # Alignments & Formats
            if col_idx == 4: # Phone
                cell.alignment = Alignment(horizontal="center", vertical="center")
                cell.number_format = "@"
            elif col_idx == 6: # Billing
                cell.alignment = Alignment(horizontal="right", vertical="center")
                cell.number_format = '₹ #,##0'
            elif col_idx in (8, 9): # Dates
                cell.alignment = Alignment(horizontal="center", vertical="center")
                cell.number_format = 'YYYY-MM-DD'
            elif col_idx == 10: # Status
                cell.alignment = Alignment(horizontal="center", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center")

    # Column Auto-Widths with generous padding
    col_widths = {
        1: 34, # Company Name
        2: 24, # Contact Person
        3: 32, # Email Address
        4: 20, # Phone
        5: 46, # Address
        6: 25, # Monthly Billing
        7: 38, # Services
        8: 20, # Start Date
        9: 20, # End Date
        10: 18 # Status
    }
    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    # Freeze panes below Row 4
    ws.freeze_panes = "A5"

    # Auto-filter on Row 4
    ws.auto_filter.ref = f"A4:J{len(sample_rows) + 4}"

    # -------------------------------------------------------------
    # Sheet 2: Guidelines & Validation Rules
    # -------------------------------------------------------------
    ws_guide = wb.create_sheet(title="Guidelines & Validation Rules")
    ws_guide.views.sheetView[0].showGridLines = True
    
    # Title Banner
    ws_guide.merge_cells("A1:D1")
    g_title = ws_guide["A1"]
    g_title.value = "SILVER STAR FACILITY MANAGEMENT — CLIENT IMPORT FIELD SPECIFICATIONS"
    g_title.font = Font(name="Segoe UI", size=12, bold=True, color=TEXT_WHITE)
    g_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    g_title.alignment = Alignment(horizontal="center", vertical="center")
    ws_guide.row_dimensions[1].height = 34

    # Header Row
    guide_headers = ["Field Name", "Requirement", "Allowed Values / Format", "Description & Guidance"]
    ws_guide.row_dimensions[2].height = 28
    for col_idx, gh in enumerate(guide_headers, 1):
        c = ws_guide.cell(row=2, column=col_idx, value=gh)
        c.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        c.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = header_border

    guide_rows = [
        ("Company Name *", "MANDATORY", "Text (2 to 255 characters)", "Official corporate entity or client campus name. Must be unique."),
        ("Contact Person *", "MANDATORY", "Full Name", "Designated client facility manager, administrative officer, or representative."),
        ("Email Address *", "MANDATORY", "Valid email (user@domain.com)", "Official correspondence and billing notification email address."),
        ("Phone Number *", "MANDATORY", "10-digit number or +91...", "Primary operational or emergency contact phone number."),
        ("Facility Address", "OPTIONAL", "Street, Area, City, PIN", "Physical premises location where facility services are deployed."),
        ("Monthly Billing (INR) *", "MANDATORY", "Positive number (e.g. 450000)", "Contracted monthly service fee in Indian Rupees (exclude commas)."),
        ("Services Provided", "OPTIONAL", "Semicolon separated list", "Services deployed (e.g., Security Services; Housekeeping; Electro-Mechanical)."),
        ("Contract Start Date", "OPTIONAL", "YYYY-MM-DD (e.g. 2026-01-01)", "Commencement date of service contract. Defaults to today if left blank."),
        ("Contract End Date", "OPTIONAL", "YYYY-MM-DD (e.g. 2027-12-31)", "Contract expiration / renewal date. Defaults to +1 year if left blank."),
        ("Account Status", "OPTIONAL", "Active | Pending | Expired", "Current operational state of account. Defaults to Active.")
    ]

    for row_idx, rdata in enumerate(guide_rows, 3):
        ws_guide.row_dimensions[row_idx].height = 24
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(rdata, 1):
            c = ws_guide.cell(row=row_idx, column=col_idx, value=val)
            c.font = Font(name="Segoe UI", size=9.5, color=TEXT_NAVY)
            c.fill = row_fill
            c.border = light_border
            
            if col_idx == 1:
                c.font = Font(name="Segoe UI", size=9.5, bold=True, color=NAVY_HEADER)
                c.alignment = Alignment(horizontal="left", vertical="center")
            elif col_idx == 2:
                c.alignment = Alignment(horizontal="center", vertical="center")
                if val == "MANDATORY":
                    c.fill = PatternFill(start_color=REQUIRED_BG, end_color=REQUIRED_BG, fill_type="solid")
                    c.font = Font(name="Segoe UI", size=9, bold=True, color=REQUIRED_TEXT)
                else:
                    c.fill = PatternFill(start_color=OPTIONAL_BG, end_color=OPTIONAL_BG, fill_type="solid")
                    c.font = Font(name="Segoe UI", size=9, bold=True, color=OPTIONAL_TEXT)
            elif col_idx == 3:
                c.alignment = Alignment(horizontal="left", vertical="center")
                c.font = Font(name="Segoe UI", size=9.5, italic=True, color="0369A1")
            else:
                c.alignment = Alignment(horizontal="left", vertical="center")

    ws_guide.column_dimensions["A"].width = 26
    ws_guide.column_dimensions["B"].width = 18
    ws_guide.column_dimensions["C"].width = 38
    ws_guide.column_dimensions["D"].width = 75
    ws_guide.freeze_panes = "A3"

    wb.save(output_path)
    print(f"Successfully saved Client template to {output_path}")


def create_employee_template(output_path):
    wb = openpyxl.Workbook()
    
    # -------------------------------------------------------------
    # Sheet 1: Employee Upload Template
    # -------------------------------------------------------------
    ws = wb.active
    ws.title = "Employee Upload Template"
    ws.views.sheetView[0].showGridLines = True
    
    # Row 1: Company Brand Title Banner
    ws.merge_cells("A1:Q1")
    cell_title = ws["A1"]
    cell_title.value = "SILVER STAR FACILITY MANAGEMENT PVT. LTD. — EMPLOYEE & STAFF BULK IMPORT TEMPLATE"
    cell_title.font = Font(name="Segoe UI", size=13, bold=True, color=TEXT_WHITE)
    cell_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell_title.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 36
    
    # Row 2: Sub-banner / Quick Instructions
    ws.merge_cells("A2:Q2")
    cell_notice = ws["A2"]
    cell_notice.value = "📌 INSTRUCTIONS: 1. Fields marked with (*) are MANDATORY.  2. Employee Code is optional (auto-generated if empty).  3. Refer to 'Departments & Roles Guide' tab for valid department & role names."
    cell_notice.font = Font(name="Segoe UI", size=9.5, italic=True, bold=True, color="0369A1")
    cell_notice.fill = PatternFill(start_color=BANNER_BG, end_color=BANNER_BG, fill_type="solid")
    cell_notice.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 24

    # Row 3: Blank separator
    ws.row_dimensions[3].height = 8

    # Row 4: Column Headers
    headers = [
        "Employee Code",
        "Full Name *",
        "Phone Number *",
        "Official Email",
        "Department *",
        "Designation *",
        "Employment Type",
        "Gender",
        "Date of Birth",
        "Blood Group",
        "Residential Address",
        "Joining Date",
        "Bank Name",
        "Account Number",
        "IFSC Code",
        "PF UAN Number",
        "Employment Status"
    ]
    
    ws.row_dimensions[4].height = 30
    for col_idx, h_text in enumerate(headers, 1):
        cell = ws.cell(row=4, column=col_idx, value=h_text)
        cell.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        cell.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = header_border

    # Sample Data Rows
    sample_rows = [
        [
            "SS-10020",
            "Suresh Gowda",
            "+91 98765 11001",
            "suresh.gowda@silverstarindia.net",
            "Security Services",
            "Security Guard",
            "Permanent",
            "Male",
            "1992-05-14",
            "O+",
            "#42, 2nd Main, BTM 2nd Stage, Bangalore - 560076",
            "2025-06-01",
            "State Bank of India",
            "30291827364",
            "SBIN0004051",
            "100928374615",
            "Active"
        ],
        [
            "SS-10021",
            "Manjula R",
            "+91 98765 11002",
            "manjula.r@silverstarindia.net",
            "Housekeeping",
            "Housekeeping Attendant",
            "Permanent",
            "Female",
            "1995-08-22",
            "B+",
            "#15, 4th Cross, Bommanahalli, Bangalore - 560068",
            "2025-07-15",
            "HDFC Bank",
            "501004928371",
            "HDFC0000128",
            "100928374616",
            "Active"
        ],
        [
            "SS-10022",
            "Karthik Nair",
            "+91 98765 11003",
            "karthik.nair@silverstarindia.net",
            "Electro-Mechanical",
            "Electrical Technician",
            "Permanent",
            "Male",
            "1990-11-03",
            "AB+",
            "#88, 1st Cross, Koramangala 4th Block, Bangalore - 560034",
            "2025-08-01",
            "ICICI Bank",
            "000201584920",
            "ICIC0000002",
            "100928374617",
            "Active"
        ]
    ]

    for row_idx, row_data in enumerate(sample_rows, 5):
        ws.row_dimensions[row_idx].height = 22
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(row_data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=val)
            cell.font = Font(name="Segoe UI", size=10, color=TEXT_NAVY)
            cell.fill = row_fill
            cell.border = light_border
            
            # Formats
            if col_idx in (1, 3, 14, 15, 16): # Code, Phone, Bank A/C, IFSC, UAN
                cell.alignment = Alignment(horizontal="center", vertical="center")
                cell.number_format = "@"
            elif col_idx in (9, 12): # Dates
                cell.alignment = Alignment(horizontal="center", vertical="center")
                cell.number_format = 'YYYY-MM-DD'
            elif col_idx in (7, 8, 10, 17): # Type, Gender, Blood, Status
                cell.alignment = Alignment(horizontal="center", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center")

    # Column Auto-Widths with generous padding
    col_widths = {
        1: 18,  # Employee Code
        2: 24,  # Full Name
        3: 20,  # Phone
        4: 34,  # Email
        5: 24,  # Department
        6: 26,  # Designation
        7: 18,  # Emp Type
        8: 14,  # Gender
        9: 16,  # DOB
        10: 14, # Blood Group
        11: 45, # Address
        12: 16, # Joining Date
        13: 24, # Bank Name
        14: 22, # Account Number
        15: 16, # IFSC
        16: 18, # PF UAN
        17: 18  # Status
    }
    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    # Freeze panes below Row 4
    ws.freeze_panes = "A5"

    # Auto-filter on Row 4
    ws.auto_filter.ref = f"A4:Q{len(sample_rows) + 4}"

    # -------------------------------------------------------------
    # Sheet 2: Guidelines & Field Specifications
    # -------------------------------------------------------------
    ws_guide = wb.create_sheet(title="Guidelines & Validation Rules")
    ws_guide.views.sheetView[0].showGridLines = True
    
    ws_guide.merge_cells("A1:D1")
    g_title = ws_guide["A1"]
    g_title.value = "SILVER STAR FACILITY MANAGEMENT — EMPLOYEE BULK IMPORT FIELD SPECIFICATIONS"
    g_title.font = Font(name="Segoe UI", size=12, bold=True, color=TEXT_WHITE)
    g_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    g_title.alignment = Alignment(horizontal="center", vertical="center")
    ws_guide.row_dimensions[1].height = 34

    guide_headers = ["Field Name", "Requirement", "Allowed Values / Format", "Description & Guidance"]
    ws_guide.row_dimensions[2].height = 28
    for col_idx, gh in enumerate(guide_headers, 1):
        c = ws_guide.cell(row=2, column=col_idx, value=gh)
        c.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        c.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = header_border

    emp_guide_rows = [
        ("Employee Code", "OPTIONAL", "Alphanumeric (e.g. SS-10020)", "Unique employee badge code. If left blank, system generates SS-XXXXX automatically."),
        ("Full Name *", "MANDATORY", "Text (Full Legal Name)", "Official full name as registered on Government photo ID (Aadhaar / Voter ID)."),
        ("Phone Number *", "MANDATORY", "10-digit mobile (+91...)", "Primary active mobile phone number used for SMS alerts and staff verification."),
        ("Official Email", "OPTIONAL", "Valid email address", "Corporate or personal email address for official HR communication and payslips."),
        ("Department *", "MANDATORY", "See Departments Guide tab", "Assigned corporate operational division (e.g. Security Services, Housekeeping)."),
        ("Designation *", "MANDATORY", "See Departments Guide tab", "Official designated role (e.g. Security Guard, Supervisor, Technician)."),
        ("Employment Type", "OPTIONAL", "Permanent | Contract | Probation", "Contractual employment classification. Defaults to 'Permanent' if omitted."),
        ("Gender", "OPTIONAL", "Male | Female | Other", "Gender identity. Defaults to 'Male' if omitted."),
        ("Date of Birth", "OPTIONAL", "YYYY-MM-DD (e.g. 1992-05-14)", "Date of birth. Employee must be at least 18 years of age per PSARA regulations."),
        ("Blood Group", "OPTIONAL", "A+ | B+ | O+ | AB+ | A- | B- | O- | AB-", "Emergency medical information printed on Smart QR ID Badge."),
        ("Residential Address", "OPTIONAL", "Full address string", "Current local residential address in Bengaluru or duty station area."),
        ("Joining Date", "OPTIONAL", "YYYY-MM-DD (e.g. 2025-06-01)", "Official date of commencement of employment. Defaults to today if omitted."),
        ("Bank Name", "OPTIONAL", "Full Bank Name", "Designated commercial bank for direct salary disbursement."),
        ("Account Number", "OPTIONAL", "Bank Account Number", "Bank account number formatted as text (leading zeros preserved)."),
        ("IFSC Code", "OPTIONAL", "11-character IFSC code", "Bank branch RTGS/NEFT/IMPS clearing code (e.g. SBIN0004051)."),
        ("PF UAN Number", "OPTIONAL", "12-digit UAN number", "Employee Provident Fund Universal Account Number (statutory compliance)."),
        ("Employment Status", "OPTIONAL", "Active | Inactive | On Leave", "Current operational onboarding status. Defaults to 'Active'.")
    ]

    for row_idx, rdata in enumerate(emp_guide_rows, 3):
        ws_guide.row_dimensions[row_idx].height = 24
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(rdata, 1):
            c = ws_guide.cell(row=row_idx, column=col_idx, value=val)
            c.font = Font(name="Segoe UI", size=9.5, color=TEXT_NAVY)
            c.fill = row_fill
            c.border = light_border
            
            if col_idx == 1:
                c.font = Font(name="Segoe UI", size=9.5, bold=True, color=NAVY_HEADER)
                c.alignment = Alignment(horizontal="left", vertical="center")
            elif col_idx == 2:
                c.alignment = Alignment(horizontal="center", vertical="center")
                if val == "MANDATORY":
                    c.fill = PatternFill(start_color=REQUIRED_BG, end_color=REQUIRED_BG, fill_type="solid")
                    c.font = Font(name="Segoe UI", size=9, bold=True, color=REQUIRED_TEXT)
                else:
                    c.fill = PatternFill(start_color=OPTIONAL_BG, end_color=OPTIONAL_BG, fill_type="solid")
                    c.font = Font(name="Segoe UI", size=9, bold=True, color=OPTIONAL_TEXT)
            elif col_idx == 3:
                c.alignment = Alignment(horizontal="left", vertical="center")
                c.font = Font(name="Segoe UI", size=9.5, italic=True, color="0369A1")
            else:
                c.alignment = Alignment(horizontal="left", vertical="center")

    ws_guide.column_dimensions["A"].width = 24
    ws_guide.column_dimensions["B"].width = 18
    ws_guide.column_dimensions["C"].width = 38
    ws_guide.column_dimensions["D"].width = 75
    ws_guide.freeze_panes = "A3"

    # -------------------------------------------------------------
    # Sheet 3: Departments & Roles Reference Guide
    # -------------------------------------------------------------
    ws_dept = wb.create_sheet(title="Departments & Roles Guide")
    ws_dept.views.sheetView[0].showGridLines = True
    
    ws_dept.merge_cells("A1:D1")
    d_title = ws_dept["A1"]
    d_title.value = "SILVER STAR FACILITY MANAGEMENT — APPROVED DEPARTMENTS & ROLES"
    d_title.font = Font(name="Segoe UI", size=12, bold=True, color=TEXT_WHITE)
    d_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    d_title.alignment = Alignment(horizontal="center", vertical="center")
    ws_dept.row_dimensions[1].height = 34

    dept_headers = ["Department Code", "Department Name", "Approved Designations / Roles", "Typical Shifts"]
    ws_dept.row_dimensions[2].height = 28
    for col_idx, dh in enumerate(dept_headers, 1):
        c = ws_dept.cell(row=2, column=col_idx, value=dh)
        c.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        c.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = header_border

    dept_rows = [
        ("DEP001", "Security Services", "Security Guard, Security Supervisor, Armed Guard, Patrol Officer, Field Officer", "Day (06:00-14:00), Evening (14:00-22:00), Night (22:00-06:00)"),
        ("DEP002", "Housekeeping", "Housekeeping Attendant, Housekeeping Supervisor, Floor Specialist, Deep Cleaner", "Morning (07:00-15:00), General (09:00-17:00)"),
        ("DEP003", "Electro-Mechanical", "HVAC Technician, Electrical Technician, Plumber, BMS Operator, Multi-Technician", "Rotational 24x7 Shift Coverage"),
        ("DEP004", "Horticulture", "Gardener / Horticulturist, Landscaping Supervisor, Lawn Maintenance Specialist", "Day Shift (08:00-16:00)"),
        ("DEP005", "Administration", "Admin Executive, Facility Coordinator, Store Incharge, Helpdesk Executive", "General Shift (09:30-18:00)"),
        ("DEP006", "Guest House Management", "Guest House Caretaker, Front Desk Assistant, Chef, Housekeeping Steward", "Split Shift / Residential Duty")
    ]

    for row_idx, rdata in enumerate(dept_rows, 3):
        ws_dept.row_dimensions[row_idx].height = 24
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(rdata, 1):
            c = ws_dept.cell(row=row_idx, column=col_idx, value=val)
            c.font = Font(name="Segoe UI", size=9.5, color=TEXT_NAVY)
            c.fill = row_fill
            c.border = light_border
            
            if col_idx == 1:
                c.alignment = Alignment(horizontal="center", vertical="center")
                c.font = Font(name="Segoe UI", size=9.5, bold=True, color=NAVY_HEADER)
            elif col_idx == 2:
                c.alignment = Alignment(horizontal="left", vertical="center")
                c.font = Font(name="Segoe UI", size=9.5, bold=True, color=TEXT_NAVY)
            elif col_idx == 3:
                c.alignment = Alignment(horizontal="left", vertical="center")
                c.font = Font(name="Segoe UI", size=9.5, color="0369A1")
            else:
                c.alignment = Alignment(horizontal="left", vertical="center")

    ws_dept.column_dimensions["A"].width = 20
    ws_dept.column_dimensions["B"].width = 26
    ws_dept.column_dimensions["C"].width = 65
    ws_dept.column_dimensions["D"].width = 45
    ws_dept.freeze_panes = "A3"

    wb.save(output_path)
    print(f"Successfully saved Employee template to {output_path}")

def create_deployment_template(output_path):
    wb = openpyxl.Workbook()
    
    # -------------------------------------------------------------
    # Sheet 1: Staff Roster & Site Deployment
    # -------------------------------------------------------------
    ws = wb.active
    ws.title = "Staff_Roster"
    ws.views.sheetView[0].showGridLines = True
    
    # Row 1: Company Brand Title Banner
    ws.merge_cells("A1:G1")
    cell_title = ws["A1"]
    cell_title.value = "SILVER STAR FACILITY MANAGEMENT PVT. LTD. — SITE STAFF DEPLOYMENT ROSTER"
    cell_title.font = Font(name="Segoe UI", size=13, bold=True, color=TEXT_WHITE)
    cell_title.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell_title.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 36
    
    # Row 2: Sub-banner / Quick Instructions
    ws.merge_cells("A2:G2")
    cell_notice = ws["A2"]
    cell_notice.value = "📌 INSTRUCTIONS: 1. Ensure Employee Code or Name is specified. 2. Select valid shifts (Day / Night / Morning / Evening). 3. Staff are automatically assigned to the designated client facility site."
    cell_notice.font = Font(name="Segoe UI", size=9.5, italic=True, bold=True, color="0369A1")
    cell_notice.fill = PatternFill(start_color=BANNER_BG, end_color=BANNER_BG, fill_type="solid")
    cell_notice.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 24

    # Row 3: Blank separator
    ws.row_dimensions[3].height = 8

    # Row 4: Column Headers
    headers = [
        "Employee Code",
        "Full Name",
        "Designation",
        "Department",
        "Phone",
        "Shift",
        "Status"
    ]
    
    ws.row_dimensions[4].height = 30
    for col_idx, h_text in enumerate(headers, 1):
        cell = ws.cell(row=4, column=col_idx, value=h_text)
        cell.font = Font(name="Segoe UI", size=10.5, bold=True, color=TEXT_WHITE)
        cell.fill = PatternFill(start_color=NAVY_ACCENT, end_color=NAVY_ACCENT, fill_type="solid")
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = header_border

    # Sample Data Rows
    sample_rows = [
        ["SS-10021", "Mahesh Patil", "Security Guard", "Security", "+91 98451 22334", "Day Shift (06:00 - 14:00)", "Active"],
        ["SS-10022", "Sunita Bai", "Housekeeper", "Housekeeping", "+91 98451 55667", "Morning Shift (07:00 - 15:00)", "Active"],
        ["SS-10023", "Venkatesh Rao", "Head Guard", "Security", "+91 98451 88990", "Day Shift (06:00 - 14:00)", "Active"],
        ["SS-10024", "Kavitha Devi", "Housekeeper", "Housekeeping", "+91 98451 99112", "Morning Shift (07:00 - 15:00)", "Active"],
        ["SS-10025", "Basavaraj H", "Security Guard", "Security", "+91 98451 33445", "Night Shift (22:00 - 06:00)", "Active"]
    ]

    for row_idx, row_data in enumerate(sample_rows, 5):
        ws.row_dimensions[row_idx].height = 22
        is_even = (row_idx % 2 == 0)
        row_fill = PatternFill(start_color=ZEBRA_BG if is_even else "FFFFFF", end_color=ZEBRA_BG if is_even else "FFFFFF", fill_type="solid")
        
        for col_idx, val in enumerate(row_data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=val)
            cell.font = Font(name="Segoe UI", size=10, color=TEXT_NAVY)
            cell.fill = row_fill
            cell.border = light_border
            
            if col_idx in (1, 5): # Code, Phone
                cell.alignment = Alignment(horizontal="center", vertical="center")
                cell.number_format = "@"
            elif col_idx in (6, 7): # Shift, Status
                cell.alignment = Alignment(horizontal="center", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center")

    col_widths = {1: 18, 2: 24, 3: 22, 4: 20, 5: 20, 6: 32, 7: 16}
    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:G{len(sample_rows) + 4}"

    wb.save(output_path)
    print(f"Successfully saved Deployment template to {output_path}")

if __name__ == "__main__":
    os.makedirs("templates", exist_ok=True)
    create_client_template("templates/Client_Bulk_Upload_Template.xlsx")
    create_employee_template("templates/Employee_Bulk_Upload_Template.xlsx")
    create_deployment_template("templates/SilverStar_Staff_Deployment_Template.xlsx")
