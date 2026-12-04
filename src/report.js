export const outlets = ['Downtown Flagship (AZ)', 'North Warehouse (PD)', 'Westside Supply (WS)'];
export const buckets = ['Not yet overdue', '1–30 days overdue', '31–60 days overdue', '61–90 days overdue', 'Over 90 days overdue'];
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const day = value => Date.parse(`${value}T00:00:00Z`);
export const shiftDate = (date, offset) => new Date(day(date) + offset * 86400000).toISOString().slice(0, 10);
export const daysPastDue = (asOf, dueDate) => Math.round((day(asOf) - day(dueDate)) / 86400000);
export const bucketIndex = days => days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
export const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const dateLabel = value => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));

const customerSeeds = [
  ['Copper Ridge Construction', 'General contractor', 'Maya Bennett', 25000],
  ['Desert Bloom Landscaping', 'Landscaping', 'Luis Ortega', 15000],
  ['Evergreen Property Services', 'Property maintenance', 'Amelia Brooks', 20000],
  ['Mesa Electric Co.', 'Electrical contractor', 'Noah Patel', 12000],
  ['Northstar Plumbing & Heating', 'Plumbing & HVAC', 'Oliver Chen', 18000],
  ['Oak & Iron Woodworks', 'Custom cabinetry', 'Emma Walsh', 10000],
  ['Pinnacle Home Builders', 'Residential construction', 'James Rivera', 30000],
  ['Red Rock Renovations', 'Remodeling contractor', 'Sofia Martinez', 15000],
  ['Summit Commercial Interiors', 'Commercial fit-outs', 'Ethan Carter', 25000],
  ['Valley View Facilities', 'Facilities maintenance', 'Ava Thompson', 12000],
  ['Westside Tile & Stone', 'Tile installation', 'Liam Foster', 10000],
  ['Willow Creek Farm Supply', 'Agricultural business', 'Isabella Reed', 8000],
];
export const customers = customerSeeds.map(([name, industry, contact, creditLimit], i) => ({
  id: `C-${1001 + i}`, name, industry, contact, creditLimit: creditLimit * 100,
  email: `accounts@${name.toLowerCase().replace(/[^a-z]/g, '')}.example`,
  phone: `(602) 555-${String(100 + i).padStart(4, '0')}`,
  address: `${120 + i * 31} Commerce Way, Phoenix, AZ 85004`,
  // Separate unfulfilled orders, not part of the 28 issued invoices or aged AR.
  awaitingFulfillment: [1250,480,0,350,1200,0,2800,650,1500,0,420,0][i] * 100,
}));

// [customer, outlet, days overdue at session start, original dollars, open dollars, term days, ACH]
const invoiceSeeds = [
  [0,0,-12,4260,4260,30], [0,1,18,3840,1840,30], [0,0,103,2150,2150,30],
  [1,2,-7,1865.50,1865.50,15], [1,0,36,3200,2200,30],
  [2,1,9,1425,1425,30,true], [2,2,68,2950,2950,30], [2,1,-20,980,980,30],
  [3,0,0,760.25,760.25,15], [3,1,25,2840,2840,30],
  [4,1,-10,3625,3625,30], [4,2,49,1875,875,15], [4,0,92,1240,1240,30],
  [5,2,14,2420,2420,15,true], [5,2,73,960,960,30],
  [6,0,-16,6850,6850,30], [6,1,31,5250,3250,30], [6,2,120,4100,4100,30],
  [7,0,4,1735,1735,15], [7,2,57,2860,2860,30],
  [8,1,-8,4580,4580,30], [8,0,83,3360,1360,30], [8,1,160,2875,2875,30],
  [9,0,22,1480,1480,30,true], [9,2,60,625.75,625.75,15],
  [10,2,-5,2190,2190,15], [10,2,-15,845,845,30],
  [11,1,2,578.50,578.50,0],
];

export function createInvoices(anchor = today()) {
  return invoiceSeeds.map(([customer, outlet, overdue, original, balance, term, inTransit = false], i) => {
    const dueDate = shiftDate(anchor, -overdue);
    return {
      invoiceNumber: `${['AZ', 'PD', 'WS'][outlet]}-${10482 + i}`,
      customerId: customers[customer].id, customerName: customers[customer].name,
      outlet: outlets[outlet], issueDate: shiftDate(dueDate, -term), dueDate,
      paymentTerms: term ? `Net ${term}` : 'Due on Receipt',
      originalAmount: original, openBalance: balance,
      status: balance < original ? 'Partially Paid' : overdue > 0 ? 'Overdue' : 'Current', inTransit,
    };
  });
}

export function createPendingOrders(anchor = today()) {
  return customers.filter(c => c.awaitingFulfillment > 0).map(c => ({
    customerId: c.id, outlet: outlets[(Number(c.id.slice(2)) - 1001) % 3],
    createdOn: shiftDate(anchor, -7), cents: c.awaitingFulfillment,
  }));
}

export function pendingTotal(orders, { asOf, outlet = 'All Outlets', customerIds }) {
  return orders.filter(o => o.createdOn <= asOf && (outlet === 'All Outlets' || o.outlet === outlet) && customerIds.includes(o.customerId)).reduce((sum,o) => sum + o.cents,0);
}

export function ageInvoice(invoice, asOf) {
  const days = daysPastDue(asOf, invoice.dueDate);
  return { ...invoice, days, bucket: bucketIndex(days), cents: Math.round(invoice.openBalance * 100),
    status: invoice.openBalance < invoice.originalAmount ? 'Partially Paid' : days > 0 ? 'Overdue' : 'Current' };
}

export function buildReport(invoices, { asOf, outlet = 'All Outlets', search = '', overdueOnly = false, sortKey = 'name', direction = 'asc' }) {
  const query = search.trim().toLowerCase();
  const filtered = invoices.filter(i => i.openBalance > 0 && i.issueDate <= asOf &&
    (outlet === 'All Outlets' || i.outlet === outlet) &&
    (!query || i.customerName.toLowerCase().includes(query) || i.invoiceNumber.toLowerCase().includes(query)));
  const grouped = new Map();
  for (const invoice of filtered) {
    const aged = ageInvoice(invoice, asOf);
    if (!grouped.has(invoice.customerId)) grouped.set(invoice.customerId, { ...customers.find(c => c.id === invoice.customerId), invoices: [], amounts: [0,0,0,0,0], total: 0 });
    const customer = grouped.get(invoice.customerId);
    customer.invoices.push(aged);
    customer.amounts[aged.bucket] += aged.cents;
    customer.total += aged.cents;
  }
  const rows = [...grouped.values()].filter(c => !overdueOnly || c.total - c.amounts[0] > 0);
  rows.sort((a,b) => {
    const value = sortKey === 'name' ? a.name.localeCompare(b.name) : sortKey === 'total' ? a.total - b.total : sortKey === 'overdue' ? (a.total-a.amounts[0])-(b.total-b.amounts[0]) : a.amounts[Number(sortKey)] - b.amounts[Number(sortKey)];
    return (direction === 'asc' ? 1 : -1) * value;
  });
  const totals = rows.reduce((acc,c) => acc.map((n,i) => n + c.amounts[i]), [0,0,0,0,0]);
  return { rows, totals, total: totals.reduce((a,b) => a+b,0), invoices: rows.flatMap(c => c.invoices) };
}

export function makeCsv(report, detailed = false) {
  const rows = detailed
    ? [['Customer', 'Outlet', 'Invoice #', 'Issue Date', 'Due Date', 'Days Past Due', 'Bucket', 'Open Balance', 'Status', 'ACH In-Transit'], ...report.invoices.map(i => [i.customerName,i.outlet,i.invoiceNumber,i.issueDate,i.dueDate,Math.max(0,i.days),buckets[i.bucket],(i.cents/100).toFixed(2),i.status,i.inTransit ? 'Yes' : 'No'])]
    : [['Customer',...buckets,'Outstanding'], ...report.rows.map(c => [c.name,...c.amounts.map(n => (n/100).toFixed(2)),(c.total/100).toFixed(2)])];
  return '\uFEFF' + rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
}
