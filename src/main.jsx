import React, { Fragment, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowUp, ArrowUpDown, Bell, Building2, ChartColumn, Check, ChevronDown, ChevronRight, ChevronsUpDown, CircleHelp, CreditCard, Download, FileSpreadsheet, FileText, Home, Info, Mail, Package, PanelLeftClose, Printer, Search, Settings, ShoppingCart, Tag, Users, Wrench, X } from 'lucide-react';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import './styles.css';
import { ageInvoice, buckets, buildReport, createInvoices, customers, dateLabel, makeCsv, money, outlets, today } from './report.js';

const invoices = createInvoices();
const initialDate = today();
const percent = (value, total) => `${total ? (value / total * 100).toFixed(1) : '0.0'}%`;
const initials = name => name.split(' ').slice(0,2).map(s => s[0]).join('');

function Modal({ children, onClose, label, drawer = false }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current.focus();
    const handle = e => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const items = [...ref.current.querySelectorAll('button, a[href], input, select, [tabindex="0"]')].filter(el => !el.disabled);
        if (!items.length) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === items[0] || document.activeElement === ref.current)) { e.preventDefault(); items.at(-1).focus(); }
        else if (!e.shiftKey && (document.activeElement === items.at(-1) || document.activeElement === ref.current)) { e.preventDefault(); items[0].focus(); }
      }
    };
    document.addEventListener('keydown', handle);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', handle); previous?.focus(); };
  }, []);
  return <div className={`overlay ${drawer ? 'drawer-overlay' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={drawer ? 'drawer' : 'modal'}>{children}</section>
  </div>;
}

function Status({ invoice }) {
  return <div className="flex flex-wrap gap-1.5"><span className={`badge ${invoice.status === 'Overdue' ? 'danger' : invoice.status === 'Partially Paid' ? 'partial' : 'current'}`}>{invoice.status}</span>{invoice.inTransit && <span className="badge transit">ACH In-Transit</span>}</div>;
}

function InvoiceTable({ items }) {
  return <table className="invoice-table"><thead><tr>{['Invoice #','Outlet','Issue Date','Due Date','Terms','Days Past Due','Status','Open Balance'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>
    {items.map(i => <tr key={i.invoiceNumber}><td className="font-bold">{i.invoiceNumber}</td><td title={i.outlet}>{i.outlet}</td><td>{dateLabel(i.issueDate)}</td><td>{dateLabel(i.dueDate)}</td><td>{i.paymentTerms}</td><td className={i.days > 0 ? 'text-red-700' : 'muted'}>{Math.max(0,i.days)}</td><td><Status invoice={i}/></td><td className="numeric font-bold">{money(i.cents)}</td></tr>)}
  </tbody></table>;
}

function App() {
  const [asOf, setAsOf] = useState(initialDate);
  const [outlet, setOutlet] = useState('All Outlets');
  const [search, setSearch] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortKey, setSortKey] = useState('name');
  const [direction, setDirection] = useState('asc');
  const [expanded, setExpanded] = useState(new Set());
  const [exportOpen, setExportOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState('');
  const exportRef = useRef(null);
  const report = buildReport(invoices, {asOf,outlet,search,overdueOnly,sortKey,direction});
  const overdue = report.total - report.totals[0];
  const allExpanded = report.rows.length > 0 && report.rows.every(c => expanded.has(c.id));
  const filtered = outlet !== 'All Outlets' || search || overdueOnly || asOf !== initialDate;
  const scopeText = `${outlet} · ${overdueOnly ? 'Customers with overdue balances' : 'All open balances'}${search.trim() ? ` · Search: “${search.trim()}”` : ''}`;
  const profileInvoices = profile ? invoices.filter(i => i.customerId === profile.id).map(i => ageInvoice(i, initialDate)) : [];
  const profileTotal = profileInvoices.reduce((n,i) => n+i.cents,0);
  const profileOverdue = profileInvoices.filter(i => i.days > 0).reduce((n,i) => n+i.cents,0);
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    const close = e => { if (!exportRef.current?.contains(e.target)) setExportOpen(false); };
    const escape = e => { if(e.key === 'Escape') { setExportOpen(false); exportRef.current?.querySelector('button')?.focus(); } };
    if (exportOpen) { document.addEventListener('mousedown',close); document.addEventListener('keydown',escape); }
    return () => { document.removeEventListener('mousedown',close); document.removeEventListener('keydown',escape); };
  }, [exportOpen]);
  const reset = () => { setAsOf(initialDate); setOutlet('All Outlets'); setSearch(''); setOverdueOnly(false); };
  const toggle = id => setExpanded(old => { const next = new Set(old); next.has(id) ? next.delete(id) : next.add(id); return next; });
  const sort = key => { setSortKey(key); setDirection(sortKey === key && direction === 'asc' ? 'desc' : 'asc'); };
  const exportCsv = detailed => {
    const blob = new Blob([makeCsv(report,detailed)], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url;
    link.download = `ar-aging-${detailed ? 'detailed' : 'summary'}-${asOf}-${outlet === 'All Outlets' ? 'all-outlets' : outlet.match(/\((.*?)\)/)[1]}${overdueOnly ? '-overdue-customers' : ''}${search ? '-filtered' : ''}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportOpen(false); setToast(`${detailed ? 'Detailed' : 'Summary'} CSV downloaded · ${detailed ? report.invoices.length + ' invoices' : report.rows.length + ' customers'}`);
  };
  const sortHeader = (key,label) => <th scope="col" aria-sort={sortKey === key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}><button onClick={() => sort(key)} className={`sort-button ${key === 'name' ? '' : 'justify-end'}`}>{label}{sortKey === key ? direction === 'asc' ? <ArrowUp size={13}/> : <ArrowDown size={13}/> : <ArrowUpDown size={12} className="sort-idle"/>}</button></th>;

  return <>
    <div className="app-shell" inert={profile || printOpen || helpOpen ? true : undefined}>
      <header className="topbar"><div className="brand"><svg width="23" height="30" viewBox="0 0 24 32" aria-hidden="true"><path d="M13 2 4 17q-3 5 2 10t9-1l6-10M15 8 9 18q-2 3 1 5t5-1l5-8M17 13l-5 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg><span>lightspeed</span><span className="retail-label">Retail</span></div><div className="flex items-center gap-6"><span className="demo-chip">Design prototype</span><button className="top-link" onClick={() => setHelpOpen(true)}>Help</button><button className="top-link" aria-label="Notifications" onClick={() => setToast('You’re all caught up. No new notifications.')}><Bell size={17}/></button><span className="top-user">Rachel</span></div></header>
      <aside className="sidebar"><nav className="icon-rail" aria-label="Main navigation">{[[Home,'Home'],[ShoppingCart,'Sell'],[Package,'Sales'],[ChartColumn,'Reporting'],[Tag,'Catalog'],[Wrench,'Services'],[Building2,'Inventory'],[Users,'Customers'],[CreditCard,'Finance'],[Settings,'Setup']].map(([Icon,label]) => <button key={label} title={label} aria-label={label} className={label === 'Customers' ? 'rail-active' : ''} onClick={() => label === 'Customers' ? reset() : setToast(`${label} is outside this AR report prototype.`)}><Icon size={20}/></button>)}<PanelLeftClose size={19} className="mt-auto mb-5 self-center text-gray-500"/></nav><nav className="secondary-nav" aria-label="Customers"><button onClick={() => setToast('Customer management is outside this AR report prototype.')}>Customers</button><button onClick={() => setToast('Customer groups are outside this AR report prototype.')}>Groups</button><button className="nav-parent" onClick={reset}>Accounts receivable</button><div className="nav-child" aria-current="page"><span/>AR aging report</div><div className="sidebar-store"><Building2 size={18}/><div><strong>Sonoran Supply Co.</strong><span>3 outlets · USD</span></div></div></nav></aside>
      <main className="main-content">
        <div className="breadcrumb"><span>Customers</span><ChevronRight size={13}/><span>Accounts receivable</span><ChevronRight size={13}/><span className="text-[#1e1e21]">Aging report</span></div>
        <div className="page-heading"><div><div className="flex items-center gap-3"><h1>AR Aging Report</h1><span className="badge neutral">Preview</span></div><p>As of {dateLabel(asOf)} <span className="mx-1.5">·</span> {outlet}</p></div><div ref={exportRef} className="export-wrap"><button className="button primary" aria-expanded={exportOpen} aria-controls="export-options" onClick={() => setExportOpen(!exportOpen)}><Download size={17}/>Export<ChevronDown size={16}/></button>{exportOpen && <div id="export-options" className="export-menu"><div className="menu-caption">EXPORT THIS VIEW</div><button onClick={() => exportCsv(false)}><FileSpreadsheet size={18}/><span>Export Summary (CSV)<small>One row per customer</small></span></button><button onClick={() => exportCsv(true)}><FileText size={18}/><span>Export Detailed (CSV)<small>One row per open invoice</small></span></button><div className="menu-divider"/><button onClick={() => {setExportOpen(false);setPrintOpen(true);}}><Printer size={18}/><span>Export / Print PDF<small>Accountant-ready report</small></span></button><div className="menu-foot">Includes your current filters · USD</div></div>}</div></div>
        <section className="kpi-grid" aria-label="AR summary">
          {[
            ['Total AR Outstanding', report.total, `${report.rows.length} customers · ${report.invoices.length} open invoices`, 'total'],
            ['Current (Not Due)', report.totals[0], `${percent(report.totals[0],report.total)} of total outstanding`, 'good'],
            ['Total Overdue', overdue, `${percent(overdue,report.total)} of total outstanding`, 'overdue'],
            ['90+ Days Overdue', report.totals[4], `${percent(report.totals[4],report.total)} of total outstanding`, 'old'],
          ].map(([label,value,detail,type]) => <article className={`kpi ${type}`} key={label}><div className="kpi-label"><span className="kpi-dot"/>{label}</div><div className="kpi-amount" data-testid={type}>{money(value)}</div><p>{detail}</p></article>)}
        </section>
        <section className="report-panel" aria-label="Aging report">
          <div className="filters"><label className="field date-field"><span>As of Date</span><input aria-label="As of Date" type="date" value={asOf} onChange={e => {if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) setAsOf(e.target.value);}}/></label><label className="field outlet-field"><span>Outlet</span><select aria-label="Outlet" value={outlet} onChange={e => setOutlet(e.target.value)}><option>All Outlets</option>{outlets.map(o => <option key={o}>{o}</option>)}</select></label><label className="field search-field"><span>Search</span><div className="search-control"><Search size={17}/><input aria-label="Search customers or invoices" placeholder="Customer name or invoice #" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button aria-label="Clear search" onClick={() => setSearch('')}><X size={15}/></button>}</div></label><button role="switch" aria-checked={overdueOnly} onClick={() => setOverdueOnly(!overdueOnly)} className="toggle-control"><span className={`toggle ${overdueOnly ? 'on' : ''}`}><span/></span>Overdue Only</button></div>
          <div className="table-toolbar"><div className="flex flex-wrap items-center gap-2"><strong>{report.rows.length} customers</strong><span className="muted">· {report.invoices.length} open invoices</span>{filtered && <button className="text-button ml-2" onClick={reset}>Reset filters</button>}</div><button className="text-button flex items-center gap-2" disabled={!report.rows.length} onClick={() => setExpanded(allExpanded ? new Set() : new Set(report.rows.map(c => c.id)))}><ChevronsUpDown size={15}/>{allExpanded ? 'Collapse All' : 'Expand All'}</button></div>
          <div className="table-scroll"><table className="aging-table"><caption className="sr-only">Customer balances by days past due, as of {dateLabel(asOf)}. All amounts in USD.</caption><thead><tr><th className="expand-cell"><span className="sr-only">Expand</span></th>{sortHeader('name','Customer')}{buckets.map((b,i) => <Fragment key={b}>{sortHeader(String(i),b)}</Fragment>)}{sortHeader('total','Total Balance')}<th><span className="sr-only">Quick action</span></th></tr></thead><tbody>
            {report.rows.map(c => <Fragment key={c.id}><tr className={`customer-row ${expanded.has(c.id) ? 'expanded-row' : ''}`} onClick={() => toggle(c.id)}><td className="expand-cell"><button aria-label={`${expanded.has(c.id) ? 'Collapse' : 'Expand'} ${c.name}`} aria-expanded={expanded.has(c.id)} aria-controls={`invoices-${c.id}`} className="expand-button" onClick={e => {e.stopPropagation();toggle(c.id);}}><ChevronRight size={16} className={expanded.has(c.id) ? 'rotate-90' : ''}/></button></td><td><button className="customer-name" onClick={e => {e.stopPropagation();setProfile(c);}}>{c.name}</button><div className="customer-meta">{c.invoices.length} open invoice{c.invoices.length > 1 ? 's' : ''}</div></td>{c.amounts.map((amount,i) => <td key={i} className={`numeric ${!amount ? 'zero' : i === 4 ? 'aged-amount' : ''}`}>{amount ? money(amount) : '—'}</td>)}<td className="numeric total-cell">{money(c.total)}</td><td><button className="profile-link" onClick={e => {e.stopPropagation();setProfile(c);}}>View Profile<ChevronRight size={13}/></button></td></tr>{expanded.has(c.id) && <tr id={`invoices-${c.id}`} className="expanded-detail"><td colSpan={9}><div className="detail-heading"><FileText size={15}/><strong>Open invoices</strong><span>for {c.name}</span></div><InvoiceTable items={c.invoices}/></td></tr>}</Fragment>)}
            {!report.rows.length && <tr><td colSpan={9}><div className="empty-state"><Search size={28}/><h3>No matching open invoices</h3><p>Try a different customer, outlet, or as-of date.</p><button className="button" onClick={reset}>Reset filters</button></div></td></tr>}
          </tbody><tfoot><tr><td/><th scope="row">Grand Total</th>{report.totals.map((n,i) => <td key={i} className={`numeric ${i === 4 && n ? 'aged-amount' : ''}`}>{money(n)}</td>)}<td className="numeric total-cell" data-testid="grand-total">{money(report.total)}</td><td className="currency-label">USD</td></tr></tfoot></table></div>
          <div className="report-footnote"><Info size={15}/><span>Aging is based on invoice due date. ACH in-transit balances remain outstanding until settled.</span><button className="text-button" onClick={() => setHelpOpen(true)}>About this report</button></div>
        </section>
        <footer className="page-footer"><span>All amounts in USD</span><span>Fictional data · Estimation prototype</span></footer>
      </main>
    </div>
    {profile && <Modal label={`${profile.name} AR profile`} drawer onClose={() => setProfile(null)}><div className="drawer-top"><span>Customer account</span><button className="icon-button" aria-label="Close customer profile" onClick={() => setProfile(null)}><X size={20}/></button></div><div className="drawer-hero"><div className="avatar">{initials(profile.name)}</div><h2>{profile.name}</h2><p>{profile.industry} <span>·</span> {profile.id}</p><div className="flex flex-wrap gap-2 mt-5"><button className="button primary" onClick={() => setToast(`Demo: statement prepared for ${profile.contact}. No email was sent.`)}><Mail size={16}/>Send Statement</button><button className="button" onClick={() => setToast(`Demo: payment recorded for ${profile.name}. Mock balances are unchanged.`)}><CreditCard size={16}/>Record Payment</button></div></div><div className="drawer-body"><div className="scope-note"><Info size={15}/><span>Live account snapshot · {dateLabel(initialDate)} · All outlets<br/>Report filters do not apply to this profile.</span></div><div className="profile-stats"><div><span>Outstanding</span><strong>{money(profileTotal)}</strong></div><div><span>Overdue</span><strong className="text-red-700">{money(profileOverdue)}</strong></div><div><span>Available credit</span><strong>{money(Math.max(0,profile.creditLimit-profileTotal))}</strong></div></div><section className="credit-card"><div className="flex justify-between gap-2"><h3>Credit limit utilization</h3><strong>{percent(profileTotal,profile.creditLimit)}</strong></div><div className="credit-track" role="progressbar" aria-label="Credit limit utilization" aria-valuenow={Math.round(profileTotal/profile.creditLimit*100)} aria-valuemin={0} aria-valuemax={100}><div style={{width:`${Math.min(100,profileTotal/profile.creditLimit*100)}%`}}/></div><p>{money(profileTotal)} used of {money(profile.creditLimit)}</p></section><section className="contact-section"><h3>Contact details</h3><dl><div><dt>Account contact</dt><dd>{profile.contact}</dd></div><div><dt>Email</dt><dd>{profile.email}</dd></div><div><dt>Phone</dt><dd>{profile.phone}</dd></div><div><dt>Address</dt><dd>{profile.address}</dd></div></dl></section><section className="profile-invoices"><h3>Open invoices <span className="badge neutral ml-2">{profileInvoices.length}</span></h3>{profileInvoices.map(i => <div className="profile-invoice" key={i.invoiceNumber}><div className="flex justify-between gap-4"><strong>{i.invoiceNumber}</strong><strong>{money(i.cents)}</strong></div><p>{i.outlet} · Due {dateLabel(i.dueDate)}</p><Status invoice={i}/></div>)}</section><p className="muted text-xs mt-5">Prototype actions show confirmation only. No emails or payments are processed.</p></div></Modal>}
    {printOpen && <Modal label="Print preview" onClose={() => setPrintOpen(false)}><div className="modal-toolbar"><div><h2>Print preview</h2><p>Summary report · {report.rows.length} customers</p></div><div className="flex gap-2"><button className="button primary" onClick={() => window.print()}><Printer size={16}/>Print / Save as PDF</button><button className="icon-button" aria-label="Close print preview" onClick={() => setPrintOpen(false)}><X size={20}/></button></div></div><article className="print-document"><div className="print-company"><div><h2>Sonoran Supply Co.</h2><p>Accounts receivable · Finance & accounting</p></div><span>USD</span></div><h1>AR Aging Report</h1><p className="print-date">As of {dateLabel(asOf)}</p><div className="print-filters"><strong>Applied filters</strong><p>{scopeText}</p></div><table className="print-table"><thead><tr><th>Customer</th>{buckets.map(b => <th key={b}>{b}</th>)}<th>Total</th></tr></thead><tbody>{report.rows.map(c => <tr key={c.id}><th>{c.name}</th>{c.amounts.map((n,i) => <td key={i}>{money(n)}</td>)}<td><strong>{money(c.total)}</strong></td></tr>)}{!report.rows.length && <tr><td colSpan={7}>No open invoices match these filters.</td></tr>}</tbody><tfoot><tr><th>Grand Total</th>{report.totals.map((n,i) => <td key={i}>{money(n)}</td>)}<td>{money(report.total)}</td></tr></tfoot></table><div className="print-notes"><p>{report.rows.length} customers · {report.invoices.length} open invoices · All amounts in USD</p><p>Current includes invoices due on the as-of date. 90+ Days means more than 90 days past due. ACH in-transit amounts remain outstanding until settlement.</p><p>Estimation prototype — fictional data. As-of date re-ages current mock balances; it does not reconstruct historical payments. Invoices issued after the as-of date are excluded.</p></div><div className="print-footer">Sonoran Supply Co. <span>AR aging summary · Generated {dateLabel(initialDate)}</span></div></article></Modal>}
    {helpOpen && <Modal label="About this report" onClose={() => setHelpOpen(false)}><div className="modal-toolbar"><h2>About this report</h2><button className="icon-button" aria-label="Close report information" onClick={() => setHelpOpen(false)}><X size={20}/></button></div><div className="help-content"><CircleHelp size={28} className="text-[#3217e3]"/><h3>A clear view of what’s outstanding</h3><p>Balances are grouped by the number of calendar days between the invoice due date and your selected as-of date. Invoices due on that date are Current; 90+ means more than 90 days overdue.</p><h3>Filters and exports stay in sync</h3><p>Search matches customer names or invoice numbers. An invoice-number search includes only matching invoices. Overdue Only keeps customers with overdue balances and includes their current invoices, too. CSVs and the printed summary use the same filtered data as the table.</p><h3>ACH is still outstanding</h3><p>An in-transit payment has not settled. Its open balance remains in the appropriate aging bucket. Partially paid invoices use the remaining balance.</p><h3>Prototype assumptions</h3><p>This is fictional, USD-only data for 12 customers and 28 invoices. Dates are seeded relative to the day you open the app. Changing As of Date re-ages those balances and excludes invoices not yet issued; it does not reconstruct historical payments, credits, or write-offs. Customer profiles show today’s full account across all outlets.</p><p>True historical reporting and settlement treatment need confirmation during engineering estimation.</p></div></Modal>}
    {toast && <div className="toast" role="status"><Check size={18}/><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={16}/></button></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
