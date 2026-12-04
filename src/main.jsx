import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowUp, Bell, Building2, ChartColumn, Check, ChevronRight, CircleHelp, CreditCard, Download, Home, Info, Package, PanelLeftClose, Printer, Search, Settings, ShoppingCart, Tag, Users, Wrench, X } from 'lucide-react';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import './styles.css';
import { ageInvoice, buckets, buildReport, createInvoices, createPendingOrders, pendingTotal, customers, dateLabel, makeCsv, money, outlets, today } from './report.js';

const invoices = createInvoices();
const initialDate = today();
const pendingOrders = createPendingOrders(initialDate);
const profileFromHash = () => customers.find(c => `#customer/${c.id}` === window.location.hash) || null;

function Modal({ children, onClose, label, className = '' }) {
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
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', handle); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={`modal ${className}`}>{children}</section>
  </div>;
}

function Status({ invoice }) {
  return <div className="flex flex-wrap gap-1.5"><span className={`badge ${invoice.status === 'Overdue' ? 'danger' : invoice.status === 'Partially Paid' ? 'partial' : 'current'}`}>{invoice.status}</span>{invoice.inTransit && <span className="badge transit">ACH In-Transit</span>}</div>;
}

function Summary({ items }) {
  return <section className="summary-strip" aria-label="Account summary">{items.map(([label,amount,detail,id]) => <div className="summary-item" key={label}><span>{label}</span><strong data-testid={id}>{money(amount)}</strong>{detail && <small>{detail}</small>}</div>)}</section>;
}

function AgingSummary({ totals, scope }) {
  return <details className="aging-overview"><summary><span>Aging summary</span><small>{scope || 'Aged by invoice due date'}</small></summary><p className="aging-explanation">Outstanding = not yet overdue + overdue. Due today is not yet overdue.</p><div className="aging-overview-values">{buckets.map((label,i) => <div key={label}><span>{label}</span><strong data-testid={`aging-${i}`}>{money(totals[i])}</strong>{i === 0 && <small>Due today or later</small>}</div>)}</div></details>;
}

function ReportFilters({ prefix = '', asOf, setAsOf, outlet, setOutlet, overdueOnly, setOverdueOnly }) {
  return <><label className="field"><span>As of date</span><input required aria-label={prefix ? `${prefix}as of date` : 'As of date'} type="date" max={initialDate} value={asOf} onChange={e => {if(!e.target.value || e.target.value <= initialDate) setAsOf(e.target.value);}}/></label><label className="field"><span>Outlet</span><select aria-label={prefix ? `${prefix}outlet` : 'Outlet'} value={outlet} onChange={e => setOutlet(e.target.value)}><option>All Outlets</option>{outlets.map(o => <option key={o}>{o}</option>)}</select></label><label className="field"><span>Customers</span><select aria-label={prefix ? `${prefix}customers` : 'Customers'} value={overdueOnly ? 'overdue' : 'all'} onChange={e => setOverdueOnly(e.target.value === 'overdue')}><option value="all">All customers</option><option value="overdue">Overdue only</option></select></label></>;
}

function CustomerIdentity({ customer }) {
  const initials = customer.name.split(/\s+/).filter(s => s !== '&').slice(0,2).map(s => s[0]).join('');
  return <div className="customer-identity"><span className="customer-thumbnail" aria-hidden="true">{initials}</span><div><a href={`#customer/${customer.id}`} className="customer-link">{customer.name}</a><span className="customer-email" title={customer.email}>{customer.email}</span></div></div>;
}

function PrintDocument({ snapshot }) {
  const {report,asOf,outlet,search,overdueOnly} = snapshot;
  return <article className="print-document">
    <div className="print-company"><div><h2>Sonoran Supply Co.</h2><p>Accounts receivable · Finance & accounting</p></div><span>USD</span></div>
    <h1>AR Aging Report</h1><p className="print-date">As of {dateLabel(asOf)} · Aged by invoice due date</p>
    <div className="print-filters"><strong>Applied filters</strong><p>{outlet} · {overdueOnly ? 'Customers with overdue balances' : 'All open balances'}{search.trim() && ` · Search: “${search.trim()}”`}</p></div>
    <table className="print-table"><thead><tr><th>Customer</th>{buckets.map(b => <th key={b}>{b}</th>)}<th>Outstanding</th></tr></thead><tbody>
      {report.rows.map(c => <tr key={c.id}><th>{c.name}</th>{c.amounts.map((n,i) => <td key={i}>{money(n)}</td>)}<td><strong>{money(c.total)}</strong></td></tr>)}
      {!report.rows.length && <tr><td colSpan={7}>No open invoices match these filters.</td></tr>}
    </tbody><tfoot><tr><th>Grand Total</th>{report.totals.map((n,i) => <td key={i}>{money(n)}</td>)}<td>{money(report.total)}</td></tr></tfoot></table>
    <div className="print-notes"><p>{report.rows.length} customers · {report.invoices.length} open invoices · All amounts in USD</p><p>Outstanding includes not-yet-overdue and overdue balances. Not yet overdue includes invoices due today or later. All day ranges measure days past the due date, not days until due. ACH in-transit amounts remain outstanding until settlement. Awaiting fulfillment is excluded from aged balances.</p><p>Estimation prototype — fictional data. As-of date re-ages current mock balances; it does not reconstruct historical payments. Invoices issued after the as-of date are excluded.</p></div>
    <div className="print-footer">Sonoran Supply Co. <span>AR aging summary · Generated {dateLabel(initialDate)}</span></div>
  </article>;
}

function App() {
  const [asOf, setAsOf] = useState(initialDate);
  const [outlet, setOutlet] = useState('All Outlets');
  const [search, setSearch] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortKey, setSortKey] = useState('name');
  const [direction, setDirection] = useState('asc');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportDate, setExportDate] = useState(initialDate);
  const [exportOutlet, setExportOutlet] = useState('All Outlets');
  const [exportOverdueOnly, setExportOverdueOnly] = useState(false);
  const [showAging, setShowAging] = useState(false);
  const [format, setFormat] = useState('summary');
  const [profile, setProfile] = useState(profileFromHash);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [printSnapshot, setPrintSnapshot] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const report = buildReport(invoices, {asOf,outlet,search,overdueOnly,sortKey,direction});
  const exportReport = exportDate ? buildReport(invoices, {asOf:exportDate,outlet:exportOutlet,search,overdueOnly:exportOverdueOnly,sortKey,direction}) : null;
  const awaiting = pendingTotal(pendingOrders, {asOf,outlet,customerIds:(search.trim() || overdueOnly ? report.rows : customers).map(c => c.id)});
  const profileInvoices = profile ? invoices.filter(i => i.customerId === profile.id).map(i => ageInvoice(i, initialDate)) : [];
  const profileTotal = profileInvoices.reduce((n,i) => n+i.cents,0);
  const profileOverdue = profileInvoices.filter(i => i.days > 0).reduce((n,i) => n+i.cents,0);
  const profileAging = profileInvoices.reduce((totals,i) => {totals[i.bucket] += i.cents;return totals;},[0,0,0,0,0]);
  const profileAvailable = profile ? Math.max(0,profile.creditLimit-profileTotal-profile.awaitingFulfillment) : 0;
  const shownInvoices = profileInvoices.filter(i => `${i.invoiceNumber} ${i.outlet}`.toLowerCase().includes(invoiceSearch.trim().toLowerCase()));

  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    const navigate = () => {setProfile(profileFromHash());setInvoiceSearch('');window.scrollTo(0,0);};
    window.addEventListener('hashchange',navigate);
    return () => window.removeEventListener('hashchange',navigate);
  }, []);
  const reset = () => {setSearch('');setOverdueOnly(false);setAsOf(initialDate);setOutlet('All Outlets');};
  const backToDashboard = () => {window.location.hash = '';};
  const sort = key => {setSortKey(key);setDirection(sortKey === key && direction === 'asc' ? 'desc' : 'asc');};
  const openExport = () => {setExportDate(asOf);setExportOutlet(outlet);setExportOverdueOnly(overdueOnly);setFormat('summary');setExportOpen(true);};
  const submitExport = e => {
    e.preventDefault();
    if (!exportReport) return;
    if (format === 'pdf') {
      setPrintSnapshot({report:exportReport,asOf:exportDate,outlet:exportOutlet,search,overdueOnly:exportOverdueOnly});
      setExportOpen(false);return;
    }
    const detailed = format === 'detailed';
    const blob = new Blob([makeCsv(exportReport,detailed)],{type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');link.href = url;
    link.download = `ar-aging-${format}-${exportDate}-${exportOutlet === 'All Outlets' ? 'all-outlets' : exportOutlet.match(/\((.*?)\)/)[1]}${exportOverdueOnly ? '-overdue-customers' : ''}${search ? '-filtered' : ''}.csv`;
    document.body.appendChild(link);link.click();link.remove();setTimeout(() => URL.revokeObjectURL(url),1000);
    setExportOpen(false);
    const count = detailed ? exportReport.invoices.length : exportReport.rows.length;
    setToast(`${detailed ? 'Detailed' : 'Summary'} CSV downloaded · ${count} ${detailed ? count === 1 ? 'invoice' : 'invoices' : count === 1 ? 'customer' : 'customers'}`);
  };
  const sortHeader = (key,label) => <th scope="col" aria-sort={sortKey === key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}><button onClick={() => sort(key)} className={`sort-button ${key === 'name' ? '' : 'justify-end'}`}>{label}{sortKey === key && (direction === 'asc' ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>;

  return <>
    <div className="app-shell" inert={exportOpen || printSnapshot || helpOpen || settingsOpen ? true : undefined}>
      <header className="topbar"><div className="brand"><svg width="23" height="30" viewBox="0 0 24 32" aria-hidden="true"><path d="M13 2 4 17q-3 5 2 10t9-1l6-10M15 8 9 18q-2 3 1 5t5-1l5-8M17 13l-5 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg><span>lightspeed</span></div><div className="flex items-center gap-6"><span className="demo-chip">Design prototype</span><button className="top-link" onClick={() => setHelpOpen(true)}>Help</button><button className="top-link" aria-label="Notifications" onClick={() => setToast('You’re all caught up. No new notifications.')}><Bell size={17}/></button><span className="top-user">Rachel</span></div></header>
      <aside className="sidebar"><nav className="icon-rail" aria-label="Main navigation">{[[Home,'Home'],[ShoppingCart,'Sell'],[Package,'Sales'],[ChartColumn,'Reporting'],[Tag,'Catalog'],[Wrench,'Services'],[Building2,'Inventory'],[Users,'Customers'],[CreditCard,'Finance'],[Settings,'Setup']].map(([Icon,label]) => <button key={label} title={label} aria-label={label} className={label === 'Customers' ? 'rail-active' : ''} onClick={() => label === 'Customers' ? backToDashboard() : setToast(`${label} is outside this AR prototype.`)}><Icon size={20}/></button>)}<PanelLeftClose size={19} className="mt-auto mb-5 self-center text-gray-500"/></nav><nav className="secondary-nav" aria-label="Customers"><button onClick={() => setToast('Customer management is outside this AR prototype.')}>Customers</button><button onClick={() => setToast('Customer groups are outside this AR prototype.')}>Groups</button><a className="nav-parent" href="#" aria-current={profile ? undefined : 'page'}>Accounts receivable</a><div className="sidebar-store"><Building2 size={18}/><div><strong>Sonoran Supply Co.</strong><span>3 outlets · USD</span></div></div></nav></aside>
      <main className="main-content">
        {!profile ? <>
          <div className="page-heading"><h1>Accounts receivable</h1></div>
          <div className="action-bar"><p>Manage customer balances and export an AR aging report.</p><div className="flex gap-2"><button className="button" onClick={() => setSettingsOpen(true)}><Settings size={16}/>Settings</button><button className="button primary" onClick={openExport}><Download size={16}/>Export report</button></div></div>
          <Summary items={[
            ['Outstanding',report.total,'All unpaid balances, including overdue','total'],
            ['Overdue',report.total-report.totals[0],'Included in outstanding','overdue'],
            ['Awaiting fulfillment',awaiting,'Added to outstanding only when fulfilled','awaiting'],
          ]}/>
          <AgingSummary totals={report.totals}/>
          <section className="content-section" aria-label="Customer balances">
            <div className="filter-row"><label className="field search-field"><span>Search</span><div className="search-control"><Search size={17}/><input aria-label="Search customers or invoices" placeholder="Customer name or invoice #" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button aria-label="Clear search" onClick={() => setSearch('')}><X size={16}/></button>}</div></label><ReportFilters prefix="Dashboard " asOf={asOf} setAsOf={value => value && setAsOf(value)} outlet={outlet} setOutlet={setOutlet} overdueOnly={overdueOnly} setOverdueOnly={setOverdueOnly}/></div>
            <div className="table-controls"><div>{report.rows.length} customers · {report.invoices.length} open invoices{(search || overdueOnly || asOf !== initialDate || outlet !== 'All Outlets') && <button className="text-button ml-4" onClick={reset}>Reset filters</button>}</div><button className="text-button" aria-expanded={showAging} onClick={() => {setShowAging(!showAging);if(showAging && /^\d$/.test(sortKey)){setSortKey('name');setDirection('asc');}}}>{showAging ? 'Hide aging columns' : 'Show aging columns'}</button></div>
            <div className="table-scroll"><table className={`aging-table ${showAging ? 'with-aging' : 'compact-table'}`}><caption className="sr-only">Customer balances by age. As of {dateLabel(asOf)}. {outlet}, USD. Outstanding includes not-yet-overdue and overdue balances.</caption><thead><tr>{sortHeader('name','Customer')}{sortHeader('total','Outstanding')}{sortHeader('overdue','Overdue')}{showAging && buckets.map((b,i) => <React.Fragment key={b}>{sortHeader(String(i),b)}</React.Fragment>)}</tr></thead><tbody>
              {report.rows.map(c => <tr className="customer-row" key={c.id} onClick={e => {if(!e.target.closest('a') && !window.getSelection()?.toString()) window.location.hash = `customer/${c.id}`;}}><th scope="row"><CustomerIdentity customer={c}/></th><td className="numeric total-cell">{money(c.total)}</td><td className="numeric">{money(c.total-c.amounts[0])}</td>{showAging && c.amounts.map((amount,i) => <td key={i} className="numeric">{money(amount)}</td>)}</tr>)}
              {!report.rows.length && <tr><td colSpan={showAging ? 8 : 3}><div className="empty-state"><h3>No matching open invoices</h3><p>Try another customer or invoice number.</p><button className="button" onClick={reset}>Reset filters</button></div></td></tr>}
            </tbody><tfoot><tr><th scope="row">Grand Total</th><td className="numeric" data-testid="grand-total">{money(report.total)}</td><td className="numeric" data-testid="overdue-total">{money(report.total-report.totals[0])}</td>{showAging && report.totals.map((n,i) => <td key={i} className="numeric">{money(n)}</td>)}</tr></tfoot></table></div>
            <div className="table-note"><span>Overdue is included in outstanding. ACH in-transit balances remain outstanding until settled.</span><button className="text-button" onClick={() => setHelpOpen(true)}>About these balances</button></div>
          </section>
        </> : <>
          <div className="page-heading profile-heading"><a href="#" className="icon-button" aria-label="Back to accounts receivable"><ArrowLeft size={23}/></a><h1>{profile.name}’s account</h1></div>
          <div className="action-bar"><p>Manage this account, pay balance, and send statements.</p><div className="flex gap-2"><button className="button" onClick={() => setToast(`Demo: payment recorded for ${profile.name}. Mock balances are unchanged.`)}>Pay account balance</button><button className="button primary" onClick={() => setToast(`Demo: statement prepared for ${profile.contact}. No email was sent.`)}>Send statement</button></div></div>
          <Summary items={[
            ['Outstanding',profileTotal,'All unpaid balances','profile-total'],['Overdue',profileOverdue,'Included in outstanding','profile-overdue'],
            ['Awaiting fulfillment',profile.awaitingFulfillment,'Added to outstanding only when fulfilled','profile-awaiting'],['Available credit',profileAvailable,null,'available-credit'],['Credit limit',profile.creditLimit,null,'credit-limit'],
          ]}/>
          <AgingSummary key={profile.id} totals={profileAging} scope={`As of ${dateLabel(initialDate)} · Aged by due date`}/>
          <section className="content-section profile-content">
            <div className="contact-line"><strong>{profile.contact}</strong><span>{profile.email}</span><span>{profile.phone}</span></div>
            <div className="section-heading invoice-heading"><h2>Invoices</h2><span>Current account · All outlets</span></div>
            <div className="search-control mb-5"><Search size={17}/><input aria-label="Search account invoices" placeholder="Search by invoice # or outlet" value={invoiceSearch} onChange={e => setInvoiceSearch(e.target.value)}/></div>
            <div className="table-scroll"><table className="account-table"><thead><tr>{['Invoice','Outlet','Created on','Due on','Terms','Status','Invoice amount','Remaining'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{shownInvoices.map(i => <tr key={i.invoiceNumber}><th scope="row">{i.invoiceNumber}</th><td>{i.outlet}</td><td>{dateLabel(i.issueDate)}</td><td>{dateLabel(i.dueDate)}</td><td>{i.paymentTerms}</td><td><Status invoice={i}/></td><td className="numeric">{money(Math.round(i.originalAmount*100))}</td><td className="numeric">{money(i.cents)}</td></tr>)}{!shownInvoices.length && <tr><td colSpan={8} className="empty-state">No matching invoices.</td></tr>}</tbody></table></div>
            <p className="table-note">Awaiting fulfillment is shown separately from issued invoices and reserves available credit in this prototype.</p>
          </section>
        </>}
        <footer className="page-footer"><span>All amounts in USD</span><span>Fictional data · Estimation prototype</span></footer>
      </main>
    </div>
    {exportOpen && <Modal label="Export AR aging report" className="export-modal" onClose={() => setExportOpen(false)}>
      <div className="modal-toolbar"><h2>Export AR aging report</h2><button className="icon-button" aria-label="Close export" onClick={() => setExportOpen(false)}><X size={20}/></button></div>
      <form onSubmit={submitExport}>
        <div className="export-body"><p className="muted">Choose the reporting date, outlet, and file format.</p>
          <div className="export-fields"><ReportFilters asOf={exportDate} setAsOf={setExportDate} outlet={exportOutlet} setOutlet={setExportOutlet} overdueOnly={exportOverdueOnly} setOverdueOnly={setExportOverdueOnly}/></div>
          <fieldset className="format-options"><legend>Format</legend>{[['summary','Summary CSV','One row per customer, with aging buckets and outstanding balance.'],['detailed','Detailed CSV','One row per invoice, with due date, aging, and open balance.'],['pdf','Summary PDF','A formatted report to print or save as PDF.']].map(([value,label,description]) => <label key={value} className={`format-option ${format === value ? 'selected' : ''}`}><input type="radio" name="format" value={value} checked={format === value} onChange={() => setFormat(value)}/><span><strong>{label}</strong><small>{description}</small></span></label>)}</fieldset>
          <div className="export-scope"><strong>Report scope</strong><p>{exportOverdueOnly ? 'Overdue customers only' : 'All customers'}{search.trim() && ` · Search: “${search.trim()}”`}</p><p>{exportReport ? `${exportReport.rows.length} customers · ${exportReport.invoices.length} invoices · ${money(exportReport.total)} outstanding` : 'Select an as-of date to calculate the report.'}</p><small>Dashboard search is included. Exports always include aging detail. Awaiting fulfillment is excluded.</small></div>
          <p className="prototype-note">Prototype: past dates re-age mock balances; historical payments are not reconstructed.</p>
        </div><div className="modal-actions"><button type="button" className="button" onClick={() => setExportOpen(false)}>Cancel</button><button className="button primary" type="submit" disabled={!exportDate}>{format === 'pdf' ? <Printer size={16}/> : <Download size={16}/>} {format === 'pdf' ? 'Preview PDF' : 'Download CSV'}</button></div>
      </form>
    </Modal>}
    {printSnapshot && <Modal label="Print preview" className="print-modal" onClose={() => setPrintSnapshot(null)}><div className="modal-toolbar"><div><h2>Print preview</h2><p>AR aging summary · {printSnapshot.report.rows.length} customers</p></div><div className="flex gap-2"><button className="button" onClick={() => {setPrintSnapshot(null);setExportOpen(true);}}>Back</button><button className="button primary" onClick={() => window.print()}><Printer size={16}/>Print / Save as PDF</button><button className="icon-button" aria-label="Close print preview" onClick={() => setPrintSnapshot(null)}><X size={20}/></button></div></div><PrintDocument snapshot={printSnapshot}/></Modal>}
    {settingsOpen && <Modal label="Accounts receivable settings" className="help-modal" onClose={() => setSettingsOpen(false)}><div className="modal-toolbar"><h2>Accounts receivable settings</h2><button className="icon-button" aria-label="Close settings" onClick={() => setSettingsOpen(false)}><X size={20}/></button></div><div className="help-content"><p>This button leads to existing accounts receivable settings in the product. The settings screen is outside this aging-report prototype.</p></div><div className="modal-actions"><button className="button primary" onClick={() => setSettingsOpen(false)}>Done</button></div></Modal>}
    {helpOpen && <Modal label="About these balances" className="help-modal" onClose={() => setHelpOpen(false)}><div className="modal-toolbar"><h2>About these balances</h2><button className="icon-button" aria-label="Close report information" onClick={() => setHelpOpen(false)}><X size={20}/></button></div><div className="help-content"><CircleHelp size={25}/><h3>View balances by date and outlet</h3><p>The dashboard defaults to today and All Outlets. Date, outlet, search, and overdue filters update the overview and customer table. Click a customer row or use its name link to open the account page. Customer accounts show today's full balance across all outlets, with their own aging summary.</p><h3>Export the view</h3><p>Export opens with your dashboard date and outlet selected. You can change them for the export without changing the dashboard. Search and overdue filters carry through. Summary CSV and PDF show aging buckets and total; the dashboard's Overdue column is a subtotal of the overdue buckets, not an additional amount.</p><h3>What the amounts include</h3><p>Outstanding includes remaining invoice balances, including ACH in-transit until settlement. Overdue is included in outstanding. Awaiting fulfillment is added to outstanding only when fulfilled, and reserves available credit in this prototype. Pending orders are scoped by outlet, creation date, and matching customers.</p><h3>Aging and filters</h3><p>Due today is Current. 90+ means more than 90 days past due. Overdue only keeps customers with overdue balances, including their current invoices. Invoice-number search narrows issued invoices; awaiting fulfillment remains the separate pending-order balance for matching customers.</p><h3>Estimation assumptions</h3><p>12 fictional customers, 28 invoices, USD only. Past dates re-age mock balances and exclude invoices or orders not yet created; historical payments, credits, fulfillment events, and write-offs are not reconstructed. Account actions show mock confirmations.</p></div></Modal>}
    {toast && <div className="toast" role="status"><Check size={18}/><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={16}/></button></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
