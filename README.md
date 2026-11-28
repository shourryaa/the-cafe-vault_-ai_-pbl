# The Vault Café

## Real customer order emails
The checkout is wired to send a real order-confirmation email to the email address entered by the customer. Email is sent server-side through Resend, so the API key is never exposed in the browser.

### Setup (one time)
1. Create a Resend account and verify your sending domain (recommended for real customers).
2. Copy `.env.example` to `.env`.
3. Put your Resend API key in `RESEND_API_KEY`.
4. Set `EMAIL_FROM` to an address on your verified domain, for example `The Vault Cafe <orders@yourdomain.com>`.
5. Run `node server.js` with Node.js 18+.
6. Open `http://localhost:3000` (do not open `index.html` directly).

After a customer places an order, the site calls `/api/notify-order`; the server emails the customer their order ID, items, total, payment method, delivery estimate and delivery address. The confirmation screen reports `Email sent ✓` when Resend accepts the message.

### Important
A real email service cannot work until you add your own provider credentials. Never put `RESEND_API_KEY` inside `index.html` or commit your `.env` file publicly.

SMS support remains optional through Twilio using the variables shown in `.env.example`.
