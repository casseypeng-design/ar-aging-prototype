import test from 'node:test';
import assert from 'node:assert/strict';
import { bucketIndex, buildReport, createInvoices, createPendingOrders, pendingTotal, customers, daysPastDue, makeCsv, outlets } from '../src/report.js';

const asOf = '2026-12-02';
const invoices = createInvoices(asOf);
test('28 open invoices, 12 customers, three outlets, and realistic payment states', () => {
  assert.equal(invoices.length,28);
  assert.equal(new Set(invoices.map(i => i.customerId)).size,12);
  assert.equal(new Set(invoices.map(i => i.outlet)).size,3);
  assert.equal(invoices.filter(i => i.inTransit).length,3);
  assert.ok(invoices.some(i => i.status === 'Partially Paid'));
  for (const i of invoices) {
    assert.ok(i.issueDate <= i.dueDate);
    assert.ok(i.openBalance > 0 && i.openBalance <= i.originalAmount);
    assert.ok(customers.some(c => c.id === i.customerId));
  }
});
test('all aging boundaries and date arithmetic across month/year/DST boundaries', () => {
  assert.deepEqual([-10,0,1,30,31,60,61,90,91,150].map(bucketIndex), [0,0,1,1,2,2,3,3,4,4]);
  assert.equal(daysPastDue('2026-03-09','2026-03-07'),2);
  assert.equal(daysPastDue('2027-01-01','2026-12-31'),1);
  assert.equal(daysPastDue('2028-03-01','2028-02-28'),2);
});
test('balances reconcile exactly in cents, including partial and in-transit invoices', () => {
  const report = buildReport(invoices,{asOf});
  const expected = invoices.reduce((sum,i) => sum + Math.round(i.openBalance*100),0);
  assert.equal(report.total,expected);
  assert.equal(report.totals.reduce((a,b) => a+b,0),expected);
  assert.equal(report.rows.reduce((a,c) => a+c.total,0),expected);
  assert.ok(report.totals.every(n => n > 0));
  const partial = report.invoices.find(i => i.invoiceNumber === 'AZ-10503');
  assert.equal(partial.cents,136000);
  assert.equal(partial.bucket,3);
});
test('outlet + invoice search + overdue filter affect both CSVs and totals consistently', () => {
  const report = buildReport(invoices,{asOf,outlet:outlets[0],search:'AZ-10484',overdueOnly:true});
  assert.equal(report.rows.length,1);
  assert.equal(report.invoices.length,1);
  assert.equal(report.total,215000);
  assert.equal(report.totals[4],215000);
  assert.equal(makeCsv(report).split('\r\n').length,2);
  assert.equal(makeCsv(report,true).split('\r\n').length,2);
  assert.ok(makeCsv(report,true).includes('AZ-10484'));
  assert.ok(!makeCsv(report,true).includes('AZ-10482'));
});
test('overdue-only is customer-level and retains current amounts for eligible customers', () => {
  const all = buildReport(invoices,{asOf});
  const filtered = buildReport(invoices,{asOf,overdueOnly:true});
  assert.equal(filtered.rows.length,11);
  assert.equal(filtered.rows.find(c => c.id === 'C-1001').total,all.rows.find(c => c.id === 'C-1001').total);
  assert.ok(filtered.rows.every(c => c.total > c.amounts[0]));
});
test('changing date re-ages invoices and excludes invoices issued later', () => {
  const invoice = invoices.find(i => i.invoiceNumber === 'AZ-10484');
  const report = buildReport([invoice],{asOf:'2026-11-19'});
  assert.equal(report.invoices[0].days,90);
  assert.equal(report.invoices[0].bucket,3);
  assert.equal(buildReport(invoices,{asOf:'2020-01-01'}).total,0);
});
test('sorting and empty filtered export', () => {
  const report = buildReport(invoices,{asOf,sortKey:'total',direction:'desc'});
  assert.ok(report.rows.every((c,i) => !i || report.rows[i-1].total >= c.total));
  const empty = buildReport(invoices,{asOf,search:'not a customer'});
  assert.equal(empty.total,0);
  assert.equal(makeCsv(empty).split('\r\n').length,1);
});

test('pending orders respect outlet and date without adding to aged AR', () => {
  const orders = createPendingOrders(asOf);
  const customerIds = customers.map(c => c.id);
  assert.equal(pendingTotal(orders,{asOf,customerIds}),865000);
  assert.equal(pendingTotal(orders,{asOf,outlet:outlets[1],customerIds}),275000);
  assert.equal(pendingTotal(orders,{asOf:'2020-01-01',customerIds}),0);
  const report = buildReport(invoices,{asOf,sortKey:'overdue',direction:'desc'});
  assert.ok(report.rows.every((c,i) => !i || report.rows[i-1].total-report.rows[i-1].amounts[0] >= c.total-c.amounts[0]));
  assert.equal(report.total,6372000);
});
