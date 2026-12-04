import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowUp, Bell, Building2, ChartColumn, Check, ChevronRight, CircleHelp, CreditCard, Download, Home, Info, Package, PanelLeftClose, Printer, Search, Settings, ShoppingCart, Tag, Users, Wrench, X } from 'lucide-react';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import './styles.css';
import { ageInvoice, buckets, buildReport, createInvoices, customers, dateLabel, makeCsv, money, outlets, today } from './report.js';

const invoices = createInvoices();
const initialDate = today();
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

function PrintDocument({ snapshot }) {
  const {report,asOf,outlet,search,overdueOnly} = snapshot;
  return <article className="print-document">
    <div className="print-company"><div><h2>Sonoran Supply Co.</h2><p>Accounts receivable · Finance & accounting</p></div><span>USD</span></div>
    <h1>AR Aging Report</h1><p className="print-date">As of {dateLabel(asOf)}</p>
    <div className="print-filters"><strong>Applied filters</strong><p>{outlet} · {overdueOnly ? 'Customers with overdue balances' : 'All open balances'}{search.trim() && ` · Search: “${search.trim()}”`}</p></div>
    <table className="print-table"><thead><tr><th>Customer</th>{buckets.map(b => <th key={b}>{b}</th>)}<th>Total</th></tr></thead><tbody>
      {report.rows.map(c => <tr key={c.id}><th>{c.name}</th>{c.amounts.map((n,i) => <td key={i}>{money(n)}</td>)}<td><strong>{money(c.total)}</strong></td></tr>)}
      {!report.rows.length && <tr><td colSpan={7}>No open invoices match these filters.</td></tr>}
    </tbody><tfoot><tr><th>Grand Total</th>{report.totals.map((n,i) => <td key={i}>{money(n)}</td>)}<td>{money(report.total)}</td></tr></tfoot></table>
    <div className="print-notes"><p>{report.rows.length} customers · {report.invoices.length} open invoices · All amounts in USD</p><p>Current includes invoices due on the as-of date. 90+ Days means more than 90 days past due. ACH in-transit amounts remain outstanding until settlement. Awaiting fulfillment is excluded from aged balances.</p><p>Estimation prototype — fictional data. As-of date re-ages current mock balances; it does not reconstruct historical payments. Invoices issued after the as-of date are excluded.</p></div>
    <div className="print-footer">Sonoran Supply Co. <span>AR aging summary · Generated {dateLabel(initialDate)}</span></div>
  </article>;
}

function App() {
  const [search, setSearch] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortKey, setSortKey] = useState('name');
  const [direction, setDirection] = useState('asc');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportDate, setExportDate] = useState(initialDate);
  const [exportOutlet, setExportOutlet] = useState('All Outlets');
  const [format, setFormat] = useState('summary');
  const [profile, setProfile] = useState(profileFromHash);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [printSnapshot, setPrintSnapshot] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState('');
  const report = buildReport(invoices, {asOf:initialDate,search,overdueOnly,sortKey,direction});
  const exportReport = exportDate ? buildReport(invoices, {asOf:exportDate,outlet:exportOutlet,search,overdueOnly,sortKey,direction}) : null;
  const awaiting = report.rows.reduce((sum,c) => sum+c.awaitingFulfillment,0);
  const profileInvoices = profile ? invoices.filter(i => i.customerId === profile.id).map(i => ageInvoice(i, initialDate)) : [];
  const profileTotal = profileInvoices.reduce((n,i) => n+i.cents,0);
  const profileOverdue = profileInvoices.filter(i => i.days > 0).reduce((n,i) => n+i.cents,0);
  const profileAvailable = profile ? Math.max(0,profile.creditLimit-profileTotal-profile.awaitingFulfillment) : 0;
  const shownInvoices = profileInvoices.filter(i => `${i.invoiceNumber} ${i.outlet}`.toLowerCase().includes(invoiceSearch.trim().toLowerCase()));

  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    const navigate = () => {setProfile(profileFromHash());setInvoiceSearch('');window.scrollTo(0,0);};
    window.addEventListener('hashchange',navigate);
    return () => window.removeEventListener('hashchange',navigate);
  }, []);
  const reset = () => {setSearch('');setOverdueOnly(false);};
  const backToDashboard = () => {window.location.hash = '';};
  const sort = key => {setSortKey(key);setDirection(sortKey === key && direction === 'asc' ? 'desc' : 'asc');};
  const openExport = () => {setExportDate(initialDate);setExportOutlet('All Outlets');setFormat('summary');setExportOpen(true);};
  const submitExport = e => {
    e.preventDefault();
    if (!exportReport) return;
    if (format === 'pdf') {
      setPrintSnapshot({report:exportReport,asOf:exportDate,outlet:exportOutlet,search,overdueOnly});
      setExportOpen(false);return;
    }
    const detailed = format === 'detailed';
    const blob = new Blob([makeCsv(exportReport,detailed)],{type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');link.href = url;
    link.download = `ar-aging-${format}-${exportDate}-${exportOutlet === 'All Outlets' ? 'all-outlets' : exportOutlet.match(/\((.*?)\)/)[1]}${overdueOnly ? '-overdue-customers' : ''}${search ? '-filtered' : ''}.csv`;
    document.body.appendChild(link);link.click();link.remove();setTimeout(() => URL.revokeObjectURL(url),1000);
    setExportOpen(false);
    const count = detailed ? exportReport.invoices.length : exportReport.rows.length;
    setToast(`${detailed ? 'Detailed' : 'Summary'} CSV downloaded · ${count} ${detailed ? count === 1 ? 'invoice' : 'invoices' : count === 1 ? 'customer' : 'customers'}`);
  };
  const sortHeader = (key,label) => <th scope="col" aria-sort={sortKey === key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}><button onClick={() => sort(key)} className={`sort-button ${key === 'name' ? '' : 'justify-end'}`}>{label}{sortKey === key && (direction === 'asc' ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>;

  return <>
    <div className="app-shell" inert={exportOpen || printSnapshot || helpOpen ? true : undefined}>
      <header className="topbar"><div className="brand"><svg width="23" height="30" viewBox="0 0 24 32" aria-hidden="true"><path d="M13 2 4 17q-3 5 2 10t9-1l6-10M15 8 9 18q-2 3 1 5t5-1l5-8M17 13l-5 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg><span>lightspeed</span></div><div className="flex items-center gap-6"><span className="demo-chip">Design prototype</span><button className="top-link" onClick={() => setHelpOpen(true)}>Help</button><button className="top-link" aria-label="Notifications" onClick={() => setToast('You’re all caught up. No new notifications.')}><Bell size={17}/></button><span className="top-user">Rachel</span></div></header>
      <aside className="sidebar"><nav className="icon-rail" aria-label="Main navigation">{[[Home,'Home'],[ShoppingCart,'Sell'],[Package,'Sales'],[ChartColumn,'Reporting'],[Tag,'Catalog'],[Wrench,'Services'],[Building2,'Inventory'],[Users,'Customers'],[CreditCard,'Finance'],[Settings,'Setup']].map(([Icon,label]) => <button key={label} title={label} aria-label={label} className={label === 'Customers' ? 'rail-active' : ''} onClick={() => label === 'Customers' ? backToDashboard() : setToast(`${label} is outside this AR prototype.`)}><Icon size={20}/></button>)}<PanelLeftClose size={19} className="mt-auto mb-5 self-center text-gray-500"/></nav><nav className="secondary-nav" aria-label="Customers"><button onClick={() => setToast('Customer management is outside this AR prototype.')}>Customers</button><button onClick={() => setToast('Customer groups are outside this AR prototype.')}>Groups</button><a className="nav-parent" href="#" aria-current={profile ? undefined : 'page'}>Accounts receivable</a><div className="sidebar-store"><Building2 size={18}/><div><strong>Sonoran Supply Co.</strong><span>3 outlets · USD</span></div></div></nav></aside>
      <main className="main-content">
        {!profile ? <>
          <div className="page-heading"><h1>Accounts receivable</h1></div>
          <div className="action-bar"><p>Manage customer balances and export an AR aging report.</p><button className="button primary" onClick={openExport}><Download size={16}/>Export report</button></div>
          <Summary items={[
            ['Outstanding',report.total,`${report.rows.length} customers · ${report.invoices.length} open invoices`,'total'],
            ['Overdue',report.total-report.totals[0],'Included in outstanding','overdue'],
            ['Awaiting fulfillment',awaiting,'Not included in outstanding','awaiting'],
          ]}/>
          <section className="content-section" aria-label="Customer balances">
            <div className="section-heading"><h2>Customer balances</h2><span>As of {dateLabel(initialDate)} · All outlets · USD</span></div>
            <div className="dashboard-filters"><div className="search-control"><Search size={17}/><input aria-label="Search customers or invoices" placeholder="Search by customer name or invoice #" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button aria-label="Clear search" onClick={() => setSearch('')}><X size={16}/></button>}</div><label className="checkbox-control"><input type="checkbox" checked={overdueOnly} onChange={e => setOverdueOnly(e.target.checked)}/>Overdue only</label>{(search || overdueOnly) && <button className="text-button" onClick={reset}>Reset filters</button>}</div>
            <div className="table-scroll"><table className="aging-table"><caption className="sr-only">Customer balances by age. As of {dateLabel(initialDate)}. All outlets, USD.</caption><thead><tr>{sortHeader('name','Customer')}{buckets.map((b,i) => <React.Fragment key={b}>{sortHeader(String(i),b)}</React.Fragment>)}{sortHeader('total','Total balance')}<th><span className="sr-only">Customer profile</span></th></tr></thead><tbody>
              {report.rows.map(c => <tr className="customer-row" key={c.id}><th scope="row">{c.name}</th>{c.amounts.map((amount,i) => <td key={i} className="numeric">{money(amount)}</td>)}<td className="numeric total-cell">{money(c.total)}</td><td><a className="profile-link" href={`#customer/${c.id}`} aria-label={`View profile for ${c.name}`}>View profile<ChevronRight size={13}/></a></td></tr>)}
              {!report.rows.length && <tr><td colSpan={8}><div className="empty-state"><h3>No matching open invoices</h3><p>Try another customer or invoice number.</p><button className="button" onClick={reset}>Reset filters</button></div></td></tr>}
            </tbody><tfoot><tr><th scope="row">Grand Total</th>{report.totals.map((n,i) => <td key={i} className="numeric">{money(n)}</td>)}<td className="numeric" data-testid="grand-total">{money(report.total)}</td><td/></tr></tfoot></table></div>
            <div className="table-note"><span>{report.rows.length} customers · ACH in-transit balances remain outstanding until settled.</span><button className="text-button" onClick={() => setHelpOpen(true)}>About these balances</button></div>
          </section>
        </> : <>
          <div className="page-heading profile-heading"><a href="#" className="icon-button" aria-label="Back to accounts receivable"><ArrowLeft size={23}/></a><h1>{profile.name}’s account</h1></div>
          <div className="action-bar"><p>Manage this account, pay balance, and send statements.</p><div className="flex gap-2"><button className="button" onClick={() => setToast(`Demo: payment recorded for ${profile.name}. Mock balances are unchanged.`)}>Pay account balance</button><button className="button primary" onClick={() => setToast(`Demo: statement prepared for ${profile.contact}. No email was sent.`)}>Send statement</button></div></div>
          <Summary items={[
            ['Outstanding',profileTotal,null,'profile-total'],['Overdue',profileOverdue,null,'profile-overdue'],
            ['Awaiting fulfillment',profile.awaitingFulfillment,null,'profile-awaiting'],['Available credit',profileAvailable,null,'available-credit'],['Credit limit',profile.creditLimit,null,'credit-limit'],
          ]}/>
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
          <div className="export-fields"><label className="field"><span>As of date</span><input required aria-label="As of date" type="date" max={initialDate} value={exportDate} onChange={e => setExportDate(e.target.value)}/></label><label className="field"><span>Outlet</span><select required aria-label="Outlet" value={exportOutlet} onChange={e => setExportOutlet(e.target.value)}><option>All Outlets</option>{outlets.map(o => <option key={o}>{o}</option>)}</select></label></div>
          <fieldset className="format-options"><legend>Format</legend>{[['summary','Summary CSV','One row per customer, with aging buckets and total balance.'],['detailed','Detailed CSV','One row per invoice, with due date, aging, and open balance.'],['pdf','Summary PDF','A formatted report to print or save as PDF.']].map(([value,label,description]) => <label key={value} className={`format-option ${format === value ? 'selected' : ''}`}><input type="radio" name="format" value={value} checked={format === value} onChange={() => setFormat(value)}/><span><strong>{label}</strong><small>{description}</small></span></label>)}</fieldset>
          <div className="export-scope"><strong>Report scope</strong><p>{search.trim() ? `Search: “${search.trim()}”` : 'All customers'}{overdueOnly ? ' · Overdue customers only' : ''}</p><p>{exportReport ? `${exportReport.rows.length} customers · ${exportReport.invoices.length} invoices · ${money(exportReport.total)} outstanding` : 'Select an as-of date to calculate the report.'}</p><small>Dashboard search and overdue filters are included. Awaiting fulfillment is excluded.</small></div>
          <p className="prototype-note">Prototype: past dates re-age mock balances; historical payments are not reconstructed.</p>
        </div><div className="modal-actions"><button type="button" className="button" onClick={() => setExportOpen(false)}>Cancel</button><button className="button primary" type="submit" disabled={!exportDate}>{format === 'pdf' ? <Printer size={16}/> : <Download size={16}/>} {format === 'pdf' ? 'Preview PDF' : 'Download CSV'}</button></div>
      </form>
    </Modal>}
    {printSnapshot && <Modal label="Print preview" className="print-modal" onClose={() => setPrintSnapshot(null)}><div className="modal-toolbar"><div><h2>Print preview</h2><p>AR aging summary · {printSnapshot.report.rows.length} customers</p></div><div className="flex gap-2"><button className="button" onClick={() => {setPrintSnapshot(null);setExportOpen(true);}}>Back</button><button className="button primary" onClick={() => window.print()}><Printer size={16}/>Print / Save as PDF</button><button className="icon-button" aria-label="Close print preview" onClick={() => setPrintSnapshot(null)}><X size={20}/></button></div></div><PrintDocument snapshot={printSnapshot}/></Modal>}
    {helpOpen && <Modal label="About these balances" className="help-modal" onClose={() => setHelpOpen(false)}><div className="modal-toolbar"><h2>About these balances</h2><button className="icon-button" aria-label="Close report information" onClick={() => setHelpOpen(false)}><X size={20}/></button></div><div className="help-content"><CircleHelp size={25}/><h3>The dashboard shows today’s balances</h3><p>Aging is part of Accounts receivable. Each customer has one summary row. View profile opens the customer account and its invoices.</p><h3>Export a dated report</h3><p>Export report groups the required as-of date and outlet with the format choice. Today and All Outlets are selected by default. Search and overdue filters carry into the export and are shown in its scope. Export settings do not change the live dashboard.</p><h3>What the amounts include</h3><p>Outstanding includes the remaining balance of issued invoices, including ACH in-transit amounts until settlement. Overdue is part of outstanding. Awaiting fulfillment is a separate mock order balance: excluded from outstanding and aging, but reserved against available credit. Confirm this treatment with the production ledger.</p><h3>Aging and filters</h3><p>Due today is Current. 90+ means more than 90 days past due. Overdue only keeps customers with overdue balances, including their current invoices. Invoice-number search limits issued balances to matching invoices; awaiting fulfillment remains the separate order balance of matching customers.</p><h3>Estimation assumptions</h3><p>12 fictional customers, 28 invoices, USD only. Dates are seeded when the app loads. Past as-of dates re-age current mock balances and exclude invoices not yet issued; historical payments, credits, and write-offs are not reconstructed. Account actions show mock confirmations.</p></div></Modal>}
    {toast && <div className="toast" role="status"><Check size={18}/><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={16}/></button></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
