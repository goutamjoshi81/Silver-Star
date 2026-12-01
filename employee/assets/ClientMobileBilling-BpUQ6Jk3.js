import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{I as t,P as n,V as r,W as i,Y as a,et as o,h as s,t as c,v as l,y as u,z as d}from"./vendor-icons-CdEbwJbD.js";import{s as f}from"./mockData-0repy0Jn.js";import{t as p}from"./vendor-react-Btr4wxVd.js";var m={name:`Silver Star Facility Management Pvt. Ltd.`,shortName:`Silver Star FM`,tagline:`Your True Business Partners`,cin:`U74999KA2014PTC075123`,gstin:`29AABCS1429B1ZB`,pan:`AABCS1429B`,address:`Electronic City Phase II, Bangalore - 560100, Karnataka, India`,phone:`+91 80 4123 4567 / +91 9620000494`,email:`info@silverstarindia.net / ops@silverstarindia.net`,website:`https://silverstarindia.net/`,ceo:`Ashok Majjige (CEO & Founder)`,certifications:`ISO 9001:2015 Certified | PSARA Licensed Facility Management Provider`};function h(e){let t=e.invoiceDate||new Date().toISOString().split(`T`)[0],n=e.dueDate||new Date(Date.now()+1296e6).toISOString().split(`T`)[0],r=Number(e.subtotal)||0,i=e.taxRate===void 0?18:e.taxRate,a=i/2*r/100,o=i/2*r/100,s=r+a+o,c=`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Tax Invoice ${e.invoiceNumber} - Silver Star</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, Arial, sans-serif; font-size: 11px; color: #1e293b; padding: 15px; }
    .no-print { margin-bottom: 20px; padding: 10px 15px; background: #f1f5f9; border-radius: 8px; display: flex; justify-content: space-between; }
    .btn { padding: 6px 12px; background: #202B75; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; }
    .header { border-bottom: 2px solid #202B75; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; }
    .title { font-size: 18px; font-weight: 800; color: #202B75; }
    .party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th { background: #202B75; color: white; padding: 7px; text-align: left; font-size: 10px; }
    td { padding: 7px; border: 1px solid #cbd5e1; font-size: 10px; }
    .totals { width: 280px; margin-left: auto; margin-bottom: 15px; }
    .totals td { padding: 4px 8px; }
    .bank-box { border: 1px solid #cbd5e1; padding: 8px; border-radius: 6px; font-size: 10px; width: 60%; }
    .sign-box { text-align: right; margin-top: 20px; font-size: 10px; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <div><strong>Official GST Tax Invoice Preview</strong> (Form GST INV-1)</div>
    <button class="btn" onclick="window.print()">🖨️ Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="title">${m.name}</div>
      <div style="color: #26BCEE; font-weight: bold;">${m.tagline}</div>
      <div>${m.address}</div>
      <div>GSTIN: <strong>${m.gstin}</strong> | PAN: <strong>${m.pan}</strong> | State: 29 Karnataka</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 14px; font-weight: bold; color: #202B75; text-transform: uppercase;">TAX INVOICE</div>
      <div>Invoice No: <strong>${e.invoiceNumber}</strong></div>
      <div>Invoice Date: <strong>${t}</strong></div>
      <div>Due Date: <strong>${n}</strong></div>
      <div>Reverse Charge: <strong>No</strong></div>
    </div>
  </div>

  <div class="party-grid">
    <div>
      <strong style="color: #202B75; text-transform: uppercase;">Billed To (Client):</strong>
      <div style="font-size: 12px; font-weight: bold; margin-top: 3px;">${e.clientName}</div>
      <div>${e.clientAddress||`Corporate Facility Campus, Bengaluru`}</div>
      <div>GSTIN: <strong>${e.clientGstin||`29AAACH2382K1Z8`}</strong></div>
      <div>State Code: 29 Karnataka</div>
    </div>
    <div>
      <strong style="color: #202B75; text-transform: uppercase;">Place of Supply:</strong>
      <div>Bengaluru, Karnataka (State Code: 29)</div>
      <div>Category: Integrated Facility & Manpower Services</div>
      <div>SAC Code: <strong>998533 (Security Services) / 998539 (Cleaning Services)</strong></div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 40px;">#</th>
        <th>Description of Services Provided</th>
        <th style="width: 80px;">SAC Code</th>
        <th style="width: 100px; text-align: right;">Taxable Value</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1</td>
        <td>
          <strong>${e.serviceDescription||`Integrated Physical Security, Housekeeping & Facility Services`}</strong>
          <div style="font-size: 9px; color: #64748b;">Comprehensive monthly deployment roster & geofenced muster compliance for period</div>
        </td>
        <td>9985</td>
        <td style="text-align: right; font-weight: bold;">₹${r.toLocaleString(`en-IN`,{minimumFractionDigits:2})}</td>
      </tr>
    </tbody>
  </table>

  <div style="display: flex; justify-content: space-between; align-items: flex-start;">
    <div class="bank-box">
      <strong style="color: #202B75;">Bank Transfer Details for NEFT / RTGS:</strong>
      <div>Beneficiary Name: <strong>${m.name}</strong></div>
      <div>Bank: State Bank of India | Electronic City Phase II Branch</div>
      <div>Account No: <strong>389201948210</strong> (Current Account)</div>
      <div>IFSC Code: <strong>SBIN0004123</strong></div>
    </div>

    <table class="totals">
      <tr>
        <td>Subtotal Taxable Amount:</td>
        <td style="text-align: right; font-weight: bold;">₹${r.toLocaleString(`en-IN`,{minimumFractionDigits:2})}</td>
      </tr>
      <tr>
        <td>CGST (9.0%):</td>
        <td style="text-align: right;">₹${a.toLocaleString(`en-IN`,{minimumFractionDigits:2})}</td>
      </tr>
      <tr>
        <td>SGST (9.0%):</td>
        <td style="text-align: right;">₹${o.toLocaleString(`en-IN`,{minimumFractionDigits:2})}</td>
      </tr>
      <tr style="background: #202B75; color: white; font-weight: bold; font-size: 11px;">
        <td style="color: white;">Invoice Total (INR):</td>
        <td style="text-align: right; color: white;">₹${s.toLocaleString(`en-IN`,{minimumFractionDigits:2})}</td>
      </tr>
    </table>
  </div>

  <div class="sign-box">
    <div>For <strong>${m.name}</strong></div>
    <div style="margin-top: 40px; font-weight: bold;">Authorized Corporate Signatory</div>
    <div style="color: #64748b; font-size: 9px;">(Digitally Authenticated Commercial Invoice)</div>
  </div>

  <script>
    window.addEventListener('load', () => setTimeout(() => window.print(), 500));
  <\/script>
</body>
</html>
  `,l=window.open(``,`_blank`);l?(l.document.open(),l.document.write(c),l.document.close()):alert(`Please allow popups to download and print the Tax Invoice.`)}var g=e(o(),1),_=p();function v({currentUser:e}){let[o,p]=(0,g.useState)([]),[m,v]=(0,g.useState)(!0),[y,b]=(0,g.useState)(``),[x,S]=(0,g.useState)(`All`),[C,w]=(0,g.useState)(null),T=()=>{let t=e?.clientId||e?.id;t?(v(!0),f.getInvoices({clientId:t}).then(e=>{p(Array.isArray(e)?e:[])}).catch(()=>p([])).finally(()=>v(!1))):(p([]),v(!1))};(0,g.useEffect)(()=>{T()},[e]);let E=o.filter(e=>{if(x!==`All`&&e.status!==x)return!1;if(!y.trim())return!0;let t=y.toLowerCase();return(e.invoiceNumber||``).toLowerCase().includes(t)||(e.billingMonth||``).toLowerCase().includes(t)||(e.billType||``).toLowerCase().includes(t)||(e.notes||``).toLowerCase().includes(t)}),D=o.reduce((e,t)=>e+(Number(t.totalAmount)||0),0),O=o.reduce((e,t)=>e+(t.status===`Paid`?Number(t.totalAmount)||0:Number(t.paidAmount)||0),0),k=Math.max(0,D-O),A=t=>{let n=t.gstBillFileUrl;if(!n||!n.startsWith(`data:`)&&!n.startsWith(`http`)){h({invoiceNumber:t.invoiceNumber,invoiceDate:t.invoiceDate,dueDate:t.dueDate,clientName:t.clientName||e?.name||`Corporate Client`,clientAddress:t.clientAddress||``,subtotal:Number(t.subtotal)||Number(t.totalAmount)||0,taxRate:(Number(t.cgstRate)||0)+(Number(t.sgstRate)||0)+(Number(t.igstRate)||0),serviceDescription:t.notes||`Facility Management Services - ${t.billingMonth||t.invoiceDate}`});return}let r=document.createElement(`a`);r.href=n,r.download=t.fileName||`${t.invoiceNumber}.pdf`,document.body.appendChild(r),r.click(),document.body.removeChild(r)};return(0,_.jsxs)(`div`,{className:`p-3.5 sm:p-4 space-y-4 max-w-md mx-auto`,children:[(0,_.jsxs)(`div`,{className:`flex items-center justify-between`,children:[(0,_.jsxs)(`div`,{children:[(0,_.jsx)(`h2`,{className:`text-base font-black text-[#1A2B79]`,children:`Bills & Tax Invoices`}),(0,_.jsx)(`p`,{className:`text-xs text-slate-500`,children:`Previous bills, manual uploads & payment confirmations`})]}),(0,_.jsx)(`button`,{type:`button`,onClick:T,className:`p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer`,title:`Refresh Bills`,children:(0,_.jsx)(l,{size:14,className:m?`animate-spin`:``})})]}),(0,_.jsxs)(`div`,{className:`grid grid-cols-3 gap-2`,children:[(0,_.jsxs)(`div`,{className:`bg-white rounded-2xl p-3 border border-slate-200 shadow-xs`,children:[(0,_.jsx)(`p`,{className:`text-[10px] text-slate-400 font-semibold`,children:`Total Billed`}),(0,_.jsxs)(`p`,{className:`text-xs font-black text-[#1A2B79] mt-0.5`,children:[`₹`,D.toLocaleString(`en-IN`)]})]}),(0,_.jsxs)(`div`,{className:`bg-emerald-50/70 rounded-2xl p-3 border border-emerald-200 shadow-xs`,children:[(0,_.jsx)(`p`,{className:`text-[10px] text-emerald-700 font-semibold`,children:`Paid`}),(0,_.jsxs)(`p`,{className:`text-xs font-black text-emerald-700 mt-0.5`,children:[`₹`,O.toLocaleString(`en-IN`)]})]}),(0,_.jsxs)(`div`,{className:`bg-amber-50/70 rounded-2xl p-3 border border-amber-200 shadow-xs`,children:[(0,_.jsx)(`p`,{className:`text-[10px] text-amber-700 font-semibold`,children:`Due`}),(0,_.jsxs)(`p`,{className:`text-xs font-black text-amber-700 mt-0.5`,children:[`₹`,k.toLocaleString(`en-IN`)]})]})]}),(0,_.jsxs)(`div`,{className:`space-y-2`,children:[(0,_.jsxs)(`div`,{className:`relative`,children:[(0,_.jsx)(`input`,{type:`text`,value:y,onChange:e=>b(e.target.value),placeholder:`Search invoice number, month, notes...`,className:`w-full bg-white border border-slate-200 rounded-2xl pl-9 pr-4 py-2 text-xs font-medium focus:ring-2 focus:ring-[#1A2B79]`}),(0,_.jsx)(s,{size:14,className:`absolute left-3 top-2.5 text-slate-400`})]}),(0,_.jsx)(`div`,{className:`flex gap-1.5`,children:[`All`,`Pending`,`Paid`].map(e=>(0,_.jsx)(`button`,{type:`button`,onClick:()=>S(e),className:`px-3 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${x===e?`bg-[#1A2B79] text-white`:`bg-white text-slate-600 border border-slate-200`}`,children:e},e))})]}),(0,_.jsx)(`div`,{className:`space-y-2.5`,children:m?(0,_.jsx)(`div`,{className:`bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-100`,children:`Loading client invoices...`}):E.length===0?(0,_.jsxs)(`div`,{className:`bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-100 space-y-1`,children:[(0,_.jsx)(u,{size:26,className:`mx-auto text-slate-300`}),(0,_.jsx)(`p`,{className:`font-bold text-slate-600`,children:`No bills available yet`}),(0,_.jsx)(`p`,{className:`text-[11px]`,children:`Invoices & uploaded bills issued to your account appear here automatically.`})]}):E.map(e=>{let n=e.status===`Paid`,o=e.gstBillFileUrl&&(e.gstBillFileUrl.startsWith(`data:`)||e.gstBillFileUrl.startsWith(`http`));return(0,_.jsxs)(`div`,{className:`bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5`,children:[(0,_.jsxs)(`div`,{className:`flex items-start justify-between gap-2`,children:[(0,_.jsxs)(`div`,{children:[(0,_.jsxs)(`div`,{className:`flex items-center gap-1.5 flex-wrap`,children:[(0,_.jsx)(`span`,{className:`font-mono font-black text-xs text-[#1A2B79]`,children:e.invoiceNumber}),(0,_.jsx)(`span`,{className:`text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200`,children:e.billType||`GST Invoice`})]}),(0,_.jsxs)(`p`,{className:`text-[11px] text-slate-500 mt-0.5 flex items-center gap-1`,children:[(0,_.jsx)(a,{size:10}),` `,e.billingMonth||e.invoiceDate,` · Due `,e.dueDate]})]}),(0,_.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${n?`bg-emerald-50 text-emerald-700 border border-emerald-200`:`bg-amber-50 text-amber-700 border border-amber-200`}`,children:[n?(0,_.jsx)(i,{size:11}):(0,_.jsx)(r,{size:11}),e.status]})]}),(0,_.jsxs)(`div`,{className:`bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between text-xs`,children:[(0,_.jsxs)(`div`,{children:[(0,_.jsx)(`span`,{className:`text-[10px] text-slate-400 block`,children:`Total Amount`}),(0,_.jsxs)(`span`,{className:`text-sm font-black text-[#1A2B79]`,children:[`₹`,Number(e.totalAmount||0).toLocaleString(`en-IN`)]})]}),(0,_.jsx)(`div`,{className:`text-right`,children:n?(0,_.jsxs)(_.Fragment,{children:[(0,_.jsx)(`span`,{className:`text-[10px] text-emerald-600 font-bold block`,children:`Payment Confirmed`}),(0,_.jsxs)(`span`,{className:`text-[10px] text-slate-500 font-mono`,children:[e.paymentDate||e.invoiceDate,` `,e.paymentMode?`· ${e.paymentMode}`:``]})]}):(0,_.jsxs)(_.Fragment,{children:[(0,_.jsx)(`span`,{className:`text-[10px] text-amber-600 font-bold block`,children:`Balance Due`}),(0,_.jsxs)(`span`,{className:`text-[11px] font-bold text-amber-700`,children:[`₹`,Number(e.balanceAmount??e.totalAmount??0).toLocaleString(`en-IN`)]})]})})]}),e.notes&&(0,_.jsx)(`p`,{className:`text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100`,children:e.notes}),(0,_.jsxs)(`div`,{className:`flex items-center gap-2 pt-1`,children:[o&&(0,_.jsxs)(`button`,{type:`button`,onClick:()=>w(e),className:`flex-1 py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer`,children:[(0,_.jsx)(t,{size:12}),` View Uploaded Bill`]}),(0,_.jsxs)(`button`,{type:`button`,onClick:()=>A(e),className:`flex-1 py-1.5 px-3 bg-[#1A2B79] hover:bg-[#14215e] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer`,children:[(0,_.jsx)(d,{size:12}),` `,o?`Download File`:`Invoice PDF`]})]})]},e.id)})}),C&&(0,_.jsx)(`div`,{className:`fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4`,children:(0,_.jsxs)(`div`,{className:`bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl`,children:[(0,_.jsxs)(`div`,{className:`px-4 py-3 bg-[#1A2B79] text-white flex items-center justify-between`,children:[(0,_.jsxs)(`div`,{children:[(0,_.jsx)(`p`,{className:`text-xs font-bold`,children:C.invoiceNumber}),(0,_.jsx)(`p`,{className:`text-[10px] text-cyan-200`,children:C.fileName||`Uploaded Bill`})]}),(0,_.jsx)(`button`,{type:`button`,onClick:()=>w(null),className:`p-1 text-white/80 hover:text-white cursor-pointer`,children:(0,_.jsx)(c,{size:18})})]}),(0,_.jsx)(`div`,{className:`p-4 bg-slate-100 max-h-[65vh] overflow-auto text-center`,children:String(C.gstBillFileUrl||``).startsWith(`data:image/`)?(0,_.jsx)(`img`,{src:C.gstBillFileUrl,alt:C.invoiceNumber,className:`max-w-full mx-auto rounded-lg shadow`}):String(C.gstBillFileUrl||``).startsWith(`data:application/pdf`)?(0,_.jsx)(`iframe`,{src:C.gstBillFileUrl,title:C.invoiceNumber,className:`w-full h-[50vh] rounded-lg bg-white`}):(0,_.jsxs)(`div`,{className:`py-8 text-xs text-slate-500 space-y-2`,children:[(0,_.jsx)(n,{size:32,className:`mx-auto text-slate-400`}),(0,_.jsx)(`p`,{children:C.fileName||`Attached Bill Document`})]})}),(0,_.jsx)(`div`,{className:`p-3 border-t flex justify-end gap-2 bg-white`,children:(0,_.jsxs)(`button`,{type:`button`,onClick:()=>A(C),className:`px-4 py-2 bg-[#1A2B79] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer`,children:[(0,_.jsx)(d,{size:13}),` Download`]})})]})})]})}export{v as default};