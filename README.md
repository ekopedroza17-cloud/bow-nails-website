# Bow Nails Beauty Bar — website

The public website: menu and prices, booking, looks, bridal showers and events, and who's in today.
It runs on **the salon's own Cloudflare account**. The time clock stays where it is, and this site only reads first names and shifts from it.

## How bookings reach you (Messenger)
1. The customer picks services, a date and time, and types their name (phone is optional).
2. They tap **Book on Messenger**. The booking is saved, and the Bow Nails Messenger chat opens with the booking already written, for example:
   > Hi Bow Nails! I'd like to book (BN-12). UV gel manicure + Chrome, Sat, Dec 6 at 2:00 PM, Total ₱450, Name: Maria
3. They tap **Send**. It lands in the page's Messenger inbox like any other chat.
4. In **Admin → Bookings**, find BN-12 and tap **Confirm**. A reply is written for you: **Copy** it and paste it in their chat. If they gave a mobile number, **Text message** is there too.

Event enquiries work the same way, with codes like EV-3.

## Google Calendar (automatic)
Every booking goes onto the Bow Nails Google Calendar the moment it comes in, with no buttons to tap:
- **New booking**: added as "Needs reply · Maria Santos · UV gel manicure (BN-12)" at the booked time, with the services, total, mobile and requests in the notes.
- **Confirm**: "Needs reply" is removed.
- **Can't take it**: the event is removed. **Undo** puts it back.
- **Event enquiries**: added as all-day events on the requested date.

If Google is ever down, the booking still goes through. It just won't be on the calendar.

The message is also copied on the customer's phone, so if the chat opens empty they can tap Paste. Facebook only lets the page reply after the customer messages first, which is why the customer sends the first message.

**Tip:** in Meta Business Suite → Inbox → Automations, turn on an **Instant reply** such as "Thanks! We got your booking and will confirm your seat shortly." Every booking then gets an answer right away, even when the salon is busy.

## Admin page
Go to `/admin` on the website and enter the admin PIN.
- **Bookings**, **Events**: Confirm, Message, Mark done, Can't take it (each one writes the message to send).
- **Prices**: change any price and tap Save prices. The website updates straight away. "Use printed menu" fills in the prices from the card.
- **Photos**: add photos from a phone or computer to Looks or Events, give them a name, pick the add-on, hide, reorder or delete.
- **Salon details**: Messenger link (needed for the Book on Messenger button), phone, hours, address and map link.

Wrong PINs: after 5, 10 and 15 wrong tries, sign-in pauses for 5 min, 30 min and 24 h on that network. 20 wrong tries from anywhere in an hour pauses everyone for 15 min.

## Photos folder (on this computer)
Put photos in `photos/looks` or `photos/events`, then double-click **Publish photos**. It shrinks them, puts them online and the website shows them in about a minute.
- File names set the order and title: `01-rose-chrome.jpg` comes first and is called "Rose chrome".
- Add `__chrome` (or accent, french, marble, cateye, blush, art) for the add-on: `02-milk-bath__chrome.jpg`.
- To take a photo down, delete it from the folder and run Publish photos again.
- The originals stay on this computer. Only the smaller copies go online.

Folder photos show first, then photos added from the admin page.

## First-time setup on the salon's Cloudflare
Do these once, signed in to the salon's Cloudflare account.

1. **Database**: Storage & Databases → D1 → Create → name it `bow-nails-website`. Copy its **Database ID** into `wrangler.toml` (replace `PASTE-THE-DATABASE-ID-HERE`). The tables create themselves on first use. If you'd like, you can paste `migrations/0001_bow_nails_website.sql` into the D1 console, but you don't have to.
2. **Photo storage**: R2 → turn it on (free tier) → Create bucket → name it `bow-nails-photos`.
3. **Connect GitHub**: Workers & Pages → Create → Import a repository → choose this website's repo. Build command: none. Deploy command: `npx wrangler deploy`. Every push to `main` goes live in about a minute.
4. **Admin PIN**: in the worker → Settings → Variables and Secrets → add a **Secret** named `ADMIN_PIN` with 6 to 8 digits. Easy PINs like 123456 or 111111 are refused.
5. `TIMECLOCK_URL` is already set in `wrangler.toml` for "who's in today". The time clock needs its `/api/public/whos-in` update deployed first. Until then, the box just stays hidden.
6. The Messenger link (https://m.me/bownailsbeautybar) is already built in. To change it, use `/admin` → **Salon details** (see "Finding the Messenger link" below).
7. **Google Calendar** (see the next section).
8. Optional: Settings → Domains & Routes → add your own domain, like bownails.ph.

## Finding the Messenger link
The link is `https://m.me/` followed by the Facebook page's username.
1. Open the Bow Nails page on Facebook in a browser and look at the address bar.
   - `facebook.com/bownailsbeautybar` → the link is `https://m.me/bownailsbeautybar`
   - `facebook.com/profile.php?id=1000123456789` (no username yet) → `https://m.me/1000123456789` works, or give the page a username first (Page settings → Page info / Username) for a nicer link.
2. Test it on a phone: open the link, and the Bow Nails chat should open in Messenger.
3. Paste it in Admin → Salon details → Messenger link → Save.

## Setting up Google Calendar (once)
Do this signed in to the **Bow Nails Google account** (the one that owns the salon calendar).
1. Go to console.cloud.google.com → create a project, e.g. "Bow Nails website".
2. APIs & Services → Library → search **Google Calendar API** → Enable.
3. IAM & Admin → Service accounts → **Create service account** (name it "bookings", no roles needed) → Done.
4. Open it → **Keys** → Add key → Create new key → **JSON**. A small file downloads.
5. In Google Calendar (calendar.google.com) → Settings → click the Bow Nails calendar:
   - **Share with specific people** → add the service account's email (ends in `.iam.gserviceaccount.com`) → choose **Make changes to events**.
   - **Integrate calendar** → copy the **Calendar ID**.
6. In the Cloudflare worker → Settings → Variables and Secrets, add two **Secrets**:
   - `GOOGLE_SERVICE_ACCOUNT`: open the downloaded file in Notepad, copy everything, paste it in.
   - `GOOGLE_CALENDAR_ID`: the Calendar ID from step 5.
7. Delete the downloaded key file from the computer. Cloudflare has it now.
8. Check Admin → Salon details. It should say "Google Calendar: on". Make a test booking and it appears on the calendar.

## For developers
- `src/worker.js` is the whole server (Cloudflare Worker + D1 + R2). `public/` is the site (`index.html`, `site.js`, `site.css`) and admin (`admin.html`, `admin.js`, `admin.css`).
- Tables are prefixed `bw_` and created lazily (`SCHEMA` in `worker.js`). Keep `migrations/0001_bow_nails_website.sql` in step: one statement per line, no `--` comments.
- `npm test` (Node 22.5+) runs the real Worker against an in-memory SQLite database, an in-memory R2 bucket, a pretend Google Calendar and the photos script.
- Google Calendar sync is `syncCalendar()` in `worker.js` (service-account JWT, `calendar.events` scope). Each booking/enquiry keeps its event ID in `gcal_id`.
- Local preview: `npm run dev` (wrangler). Put a test PIN in `.dev.vars` as `ADMIN_PIN=...`; that file is not uploaded to GitHub.
