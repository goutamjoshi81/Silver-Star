import json

with open('templates/templates_b64.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

content = f"""// ============================================================
// SILVER STAR FACILITY MANAGEMENT - ENTERPRISE STYLED TEMPLATES (BASE64)
// Pre-compiled, professionally designed .xlsx templates generated with openpyxl
// Features: Corporate branding banner, guidelines sheet, freeze panes, auto-filters,
// and formatted sample data.
// ============================================================

export const CLIENT_TEMPLATE_XLSX_B64 = '{data["client"]}';

export const EMPLOYEE_TEMPLATE_XLSX_B64 = '{data["employee"]}';

export const DEPLOYMENT_TEMPLATE_XLSX_B64 = '{data["deployment"]}';
"""

with open('platform/packages/mock-data/styledTemplatesData.ts', 'w', encoding='utf-8') as out:
    out.write(content)

print("Successfully wrote platform/packages/mock-data/styledTemplatesData.ts")
