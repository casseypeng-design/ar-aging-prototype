# Exportable AR Aging Report

React + Tailwind CSS single-page estimation prototype in a Lightspeed Retail X-Series-style shell. All customer, contact, and financial data is fictional. No backend or real payment/email processing.

## Run

```sh
npm ci
npm run dev
```

`npm run build` produces a self-contained static site in `dist/`. Fonts are bundled locally. GitHub Actions publishes the build to GitHub Pages.

## Included

- 12 B2B customers, 28 open invoices, 3 outlets; partial payments and 3 ACH in-transit invoices.
- Dynamic aging, customer-level overdue filter, outlet and invoice/customer search.
- Sortable customer summaries, expandable invoice details, exact cent-based totals.
- Browser CSV downloads (summary and detailed) using the active filters.
- Accountant-style summary print preview and native Print / Save as PDF.
- Customer account drawer, credit utilization, contact information, simulated actions.
- Responsive layout, keyboard focus trapping, Escape dismissal, status announcements.

## Estimation assumptions

- USD only. Dates are seeded relative to the local day when the app loads; the fixture remains stable until reload.
- As-of changes re-age current mock balances. Invoices issued later than the selected date are excluded. Historical payments, credits, and write-offs are not reconstructed.
- Due today is Current. 90+ means **more than** 90 days past due.
- Partially paid invoices age their remaining balance. ACH in-transit amounts stay outstanding until settled; the full marked invoice balance is considered in transit for this mock.
- Overdue Only filters customers, retaining current invoices for customers who also owe overdue amounts.
- Invoice-number search includes matching invoices only. Customer-name search includes that customer's invoices. All filters combine.
- Customer profiles explicitly show today's whole account across all outlets, independently of report filters.
- Statement/payment actions show mock confirmations without altering data.
- PDF is the summary report; CSV detailed provides invoice-level handoff.

## Verify

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Tests cover aging boundaries, calendar arithmetic, balances, filters, sorting, CSV file downloads, print invocation/styles, drawer interactions, and mobile overflow. Public deployment contains only the built prototype and fictional data.
