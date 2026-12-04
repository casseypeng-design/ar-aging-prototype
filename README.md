# Exportable AR Aging Report

React + Tailwind CSS single-page estimation prototype in a Lightspeed Retail X-Series-style shell. Aging is integrated into the Accounts receivable dashboard; reports are exported from a focused dialog. All customer, contact, and financial data is fictional. No backend or real payment/email processing.

## Run

```sh
npm ci
npm run dev
```

`npm run build` produces a self-contained static site in `dist/`. Fonts are bundled locally. GitHub Actions publishes the build to GitHub Pages.

## Included

- 12 B2B customers, 28 open invoices, 3 outlets; partial payments and 3 ACH in-transit invoices.
- Clean, sortable customer aging summaries with customer/invoice search, date, outlet, and optional overdue filter. Customer cells include initials thumbnails and email; clicking a row opens the account, with a name link for keyboard navigation.
- Outstanding, Overdue, and Awaiting fulfillment totals in a profile-style summary strip.
- Aging overview shows all five buckets on the dashboard and customer page. Dashboard table includes an Overdue subtotal (already included in total balance).
- Export report dialog groups required as-of date, outlet, and CSV/PDF format. Dashboard date/outlet are copied into the dialog; changes there affect only the export.
- Browser CSV downloads (summary and detailed) using export settings plus the active dashboard filters.
- Accountant-style summary print preview and native Print / Save as PDF.
- Clicking a customer opens a full account page with contact information, invoices, aging, credit amounts, and simulated actions. Hash navigation supports browser back and reload.
- Secondary Settings button opens an explicit placeholder for the existing product settings destination; no new settings behavior is proposed.
- Responsive layout, keyboard focus trapping in dialogs, Escape dismissal, status announcements.

## Estimation assumptions

- USD only. Dates are seeded relative to the local day when the app loads; the fixture remains stable until reload.
- As-of changes re-age current mock balances. Invoices issued later than the selected date are excluded. Historical payments, credits, and write-offs are not reconstructed.
- Due today is Current. 90+ means **more than** 90 days past due.
- Partially paid invoices age their remaining balance. ACH in-transit amounts stay outstanding until settled; the full marked invoice balance is considered in transit for this mock.
- Overdue Only filters customers, retaining current invoices for customers who also owe overdue amounts.
- Invoice-number search includes matching invoices only. Customer-name search includes that customer's invoices. All filters combine.
- Customer profiles explicitly show today's whole account across all outlets, independently of report filters.
- Dashboard defaults to today and all outlets. Date/outlet changes recalculate its totals and aging. Future dates are not accepted for reporting.
- Awaiting fulfillment is $8,650 in separate mock unfulfilled orders. It is excluded from outstanding and aging, and reserves available credit. Validate this accounting treatment; it is not an assertion about the production ledger.
- Search scopes issued balances; awaiting fulfillment is the separate order balance of matching customers, not an invoice-level amount.
- Pending orders have outlet and creation-date fixtures so the awaiting amount respects dashboard scope. Pending amounts remain excluded from aged AR. Helper copy: “Added to outstanding only when fulfilled”.
- Statement/payment actions show mock confirmations without altering data.
- PDF is the summary report; CSV detailed provides invoice-level handoff.

## Verify

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Tests cover aging boundaries, calendar arithmetic, balances, filters, sorting, CSV downloads, export date validation, PDF settings, print invocation/styles, customer-page navigation, and mobile overflow. Public deployment contains only the built prototype and fictional data.
