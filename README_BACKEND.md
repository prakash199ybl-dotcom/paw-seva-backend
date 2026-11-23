# 🐾 Paw Seva — Backend (API Server)

The backend is the "brain" of Paw Seva. It checks who the user is, saves data in the database, sends OTP,
talks to Google, Cloudinary, MSG91 and WhatsApp, and gives data to the website.

- **Live API:** https://paw-seva-backend.onrender.com
- **Website (frontend):** https://paw-seva.netlify.app
- **Built with:** Node.js + Express + MongoDB (Mongoose)

For the website side read `README_FRONTEND.md`. For every technology read `TECH_STACK_EXPLAINED.md`.
For a deeper file-by-file flow read `BACKEND_FILES_WORKFLOW.md`.

---

## 1. What the backend does

| Job | Simple explanation |
|-----|--------------------|
| Login and sign up | Sign up, email + password (admin), mobile OTP, Google login |
| Safety | Gives each logged-in user a JWT token. Protected routes check the token |
| Users | Admin can search users, see city and email, disable or enable users |
| Rescues | Logged-in users report rescues. Volunteers and NGOs accept. Admin resolves or deletes |
| Donations | Saves donation records. Admin sees totals |
| Feeding logs | Feeders save where and how many animals they fed |
| Community wall | Saves photo/video posts with likes. Only the owner or admin can delete |
| Stories banner | Saves stories, builds a 12-hour queue, admin can approve or pin |
| Media upload | Gives a signed ticket so the browser sends files straight to Cloudinary |
| OTP delivery | Sends OTP by SMS (MSG91) or WhatsApp. In test mode it shows the OTP on screen |

---

## 2. Technology used (short)

Node.js, Express, MongoDB Atlas, Mongoose, JWT, bcryptjs, CORS, dotenv, Cloudinary, google-auth-library,
MSG91, WhatsApp Cloud API, Render (hosting), UptimeRobot (keeps the server awake), Git and GitHub.

---

## 3. Files and what each one does

**Main files**
- `server.js` — starts the server, connects the database, adds middleware, mounts all routes, handles errors, and creates the admin account on first start.
- `package.json` — list of packages and the start commands.
- `.env` — secret settings. Never upload it to GitHub and never share it in a zip.
- `.gitignore` — tells Git to ignore `.env` and `node_modules`.

**config/**
- `db.js` — connects to MongoDB using `MONGODB_URI`.
- `cloudinary.js` — Cloudinary settings; tells if Cloudinary is configured.

**middleware/** (checkers that run before a route)
- `auth.js` — `protect` reads the token and finds the user; `authorizeRoles` allows only chosen roles.
- `adminOnly.js` — lets only the admin pass.
- `activeUser.js` — makes sure the user exists and is not disabled.

**models/** (shape of the data)
- `User.js` — name, email, password (hashed), phone, role, city, active flag, OTP (hashed), Google ID.
- `Rescue.js` — description, location, severity, status, who reported, who accepted.
- `Donation.js` — donor, amount, campaign, status.
- `FeedingLog.js` — feeder, location, animal count, animal type, food, notes.
- `Activity.js` — community wall post: name, type, caption, location, media link, likes, owner.
- `Story.js` — banner story: media link, type, duration, caption, location, status, pinned flag.

**controllers/** (the real work)
- `authController.js` — sign up, email login, send OTP, login with OTP, current user, update profile.
- `socialAuthController.js` — Google login and the public config for the website.
- `rescueController.js`, `donationController.js`, `feedingController.js` — logic for rescues, donations and feeding logs.

**routes/** (web addresses)
- `auth.js`, `users.js`, `rescues.js`, `donations.js`, `feeding.js`, `activities.js`, `stories.js`.

**utils/**
- `otpDelivery.js` — decides how to send the OTP (SMS, WhatsApp or screen) and sends it.

---

## 4. What you need

- Node.js 18 or newer.
- A free MongoDB Atlas account.
- Git and a GitHub account.
- Optional: Cloudinary, Google Cloud, MSG91 and Meta (WhatsApp) accounts.

**Run on your computer:** open the Backend folder in a terminal, install the packages with npm
(also install `cloudinary` and `google-auth-library` if missing), then start with `npm run dev`.
Open `http://localhost:5000`. You will see the message "Paw Seva API is running".

---

## 5. Settings (environment variables)

Keep them in `.env` on your computer, and in Render → Environment on the live server.

| Setting | Needed? | Meaning |
|---------|---------|---------|
| `NODE_ENV` | Yes | `production` on Render |
| `PORT` | Yes | `5000` |
| `MONGODB_URI` | Yes | Atlas connection string. The code reads exactly this name |
| `JWT_SECRET` | Yes | Long random text used to sign tokens |
| `JWT_EXPIRE` | Optional | Token life, for example 7 days |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Yes | The admin account is made from these on first start |
| `OTP_SHOW_ON_SCREEN` | Testing only | `true` shows the OTP on screen until real SMS works |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | For SMS | MSG91 details |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME` | For WhatsApp | Meta details |
| `WHATSAPP_TEMPLATE_LANG`, `WHATSAPP_API_VERSION` | Optional | Default language and API version (check Meta docs for the latest version) |
| `GOOGLE_CLIENT_ID` | For Google | Public client ID from Google Cloud (no secret needed) |
| `INSTAGRAM_URL` | Optional | Your Instagram page link (used by the footer icon) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For photo/video | Cloudinary details |
| `STORY_AUTO_APPROVE` | Optional | `false` (default) means admin approves first |
| `STORY_FRESH_HOURS` | Optional | `12` by default |
| `STORY_MIN_QUEUE` | Optional | `10` by default; old stories fill the queue if fewer |

---

## 6. API list

Base address: `https://paw-seva-backend.onrender.com/api`

**Auth (`/auth`)**

| Method | Path | Who | What it does |
|--------|------|-----|--------------|
| POST | `/signup` | Public | Create an account and get a token |
| POST | `/login` | Public | Email + password login (used by admin) |
| POST | `/send-otp` | Public | Send OTP to a registered number (channel: SMS or WhatsApp) |
| POST | `/login-phone` | Public | Check OTP and log in |
| POST | `/google` | Public | Check a Google token and log in |
| GET | `/public-config` | Public | Tells the website which login options are ready (no secrets) |
| GET | `/me` | Login | Current user |
| PUT | `/update` | Login | Change name, phone, city |

**Users (`/users`) — admin only**

| Method | Path | What it does |
|--------|------|--------------|
| GET | `/` | List users. Search by name, phone, city or email. Filter by role |
| GET | `/stats/overview` | Count of users by role |
| PATCH | `/:id/toggle` | Disable or enable a user |
| DELETE | `/:id` | Delete a user (never the admin) |

**Rescues (`/rescues`) — login needed**

| Method | Path | Who | What it does |
|--------|------|-----|--------------|
| GET | `/` | Login | List rescues |
| POST | `/` | Login | Report a rescue (description at least 10 characters) |
| GET | `/:id` | Login | One rescue |
| PATCH | `/:id/accept` | Volunteer, NGO, admin | Accept a rescue |
| PATCH | `/:id` | Admin | Change status |
| DELETE | `/:id` | Admin | Delete |

**Donations (`/donations`)**: list and add records (login needed), stats (admin). No real payment yet.

**Feeding (`/feeding`)**: list (login), add (Feeder or admin), stats and delete (admin).

**Community wall (`/activities`)**

| Method | Path | Who | What it does |
|--------|------|-----|--------------|
| GET | `/` | Public | Latest 20 posts |
| POST | `/` | Login | Add a post (media link from Cloudinary) |
| POST | `/:id/like` | Public | Like or unlike (never below 0) |
| DELETE | `/:id` | Owner or admin | Delete a post |

**Stories (`/stories`)**

| Method | Path | Who | What it does |
|--------|------|-----|--------------|
| GET | `/` | Public | The banner queue |
| GET | `/upload-signature` | Login | Ticket to upload to Cloudinary |
| POST | `/` | Login | Save a story after upload |
| GET | `/manage` | Admin | List pending or approved stories |
| PATCH | `/:id/approve` | Admin | Approve |
| PATCH | `/:id/pin` | Admin | Pin or unpin |
| DELETE | `/:id` | Owner or admin | Delete |

---

## 7. How login works (backend side)

**Mobile OTP**
1. The website asks for an OTP for a phone number.
2. The server checks that the user exists, is active, and that admin rules are met.
3. It makes a random 6-digit OTP and sends it by SMS or WhatsApp (or shows it on screen in test mode).
4. It saves only a hash of the OTP with a 10-minute expiry.
5. The user types the OTP. The server compares it, removes it (one use only) and returns a token.

**Google**
1. The website gets a signed token from Google and sends it to the server.
2. The server checks the signature, our app ID and the expiry. The email must be verified.
3. It finds or creates the user and returns its own token.

**Admin** logs in with email and password.

**OTP safety rules:** expires in 10 minutes, works once, 5 wrong tries maximum, 30 seconds between requests,
never saved as plain text. Admin OTP login works only when real SMS or WhatsApp is set up.
A Google login never opens an admin account. An old account with the same email is not auto-linked.

---

## 8. Setting up each login option

**Google (free, no billing needed)**
1. Create a project in Google Cloud. Skip the free-trial and card page.
2. Open Google Auth Platform, choose External, and add the app name and your email.
3. Create a Web application client. Add `https://paw-seva.netlify.app` as the allowed JavaScript origin (no slash at the end).
4. Copy the Client ID into the `GOOGLE_CLIENT_ID` setting on Render.
5. In Testing mode only listed test users can log in. To allow everyone, publish the app and use only the basic profile and email permissions.

**Instagram:** login for normal users is not possible. Meta closed the old API on 4 December 2024 and the new one is for Business and Creator accounts only. The Instagram login button is hidden. Use `INSTAGRAM_URL` for the footer link.

**MSG91 (SMS OTP)**
1. Complete DLT registration (an Indian rule): entity, sender ID and OTP template. This takes some days.
2. Create the template in MSG91, copy the template ID, and create an auth key.
3. New auth keys may block unknown server IPs. The simplest fix is to turn IP security off for this key (keep the key secret).
4. Add `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID` on Render and remove `OTP_SHOW_ON_SCREEN`.

**WhatsApp OTP**
1. Make a Meta Business account, a WhatsApp Business account and a number for the Cloud API.
2. Create an Authentication template and wait for approval.
3. Create a permanent access token.
4. Add the three WhatsApp settings on Render. This is written to Meta's documented format but is not tested on the live API, so test with one number first.

---

## 9. Stories and Cloudinary (backend part)

- Photos and videos do not go to MongoDB. The browser uploads them straight to Cloudinary with a signed ticket.
- The database stores only the link, type, caption, location, status and pin flag.
- The server accepts only links from your own Cloudinary account and checks the video length (35 seconds on the server, 30 on the website).
- Queue: pinned stories (max 5) + approved stories from the last 12 hours + older ones to reach 10.
  Old stories are not deleted; they only leave the fresh list.
- Delete: only the owner or admin. The Cloudinary file is also removed unless a wall post still uses it.

---

## 10. Deploy step by step

1. **MongoDB Atlas:** create a free cluster, a database user, allow all IPs, and copy the connection string with `/pawseva` before the `?`.
2. **GitHub:** push the Backend folder to the repo `paw-seva-backend` (the `.env` file must stay out).
3. **Render:** New → Web Service → connect the repo → build with npm install → start with `node server.js` → add all settings → Deploy.
4. **UptimeRobot:** add an HTTP monitor on the Render address every 5 minutes so the free server does not sleep.
5. Every push to `main` deploys again automatically.

---

## 11. Test checklist

1. Open the API address — the welcome message appears.
2. Open `/api/auth/public-config` — `googleClientId` shows when Google is set.
3. Log in with OTP — story upload works (real token).
4. Disable a user in the admin panel — that user cannot log in.
5. Upload a story — admin approves — it shows in the banner.
6. Try deleting someone else's post — it is blocked.

## 12. Common problems

| Problem | Reason | Fix |
|---------|--------|-----|
| "uri must be a string, got undefined" | Wrong setting name | The setting must be called `MONGODB_URI` |
| Cannot find module `cloudinary` or `google-auth-library` | Not installed or not pushed | Install them and commit `package.json` and `package-lock.json` |
| "Route ... not found" | New route not added in `server.js` | Check `/api/stories` and `/api/activities` are mounted |
| 503 "SMS service not configured" | No SMS keys and screen mode off | Add MSG91 keys, or use `OTP_SHOW_ON_SCREEN` for testing |
| Google access blocked | App is in Testing mode | Add test users or publish the app |
| First request is slow | Free server was asleep | Use UptimeRobot |
| "Media upload not configured" | Cloudinary settings missing | Add the 3 Cloudinary settings |

---

## 13. Known limits and pending (backend)

- The sign-up OTP is checked only in the browser, not on the server.
- Donations are only records. There is no payment gateway yet (Razorpay is pending).
- Rescue and donation lists show all records to any logged-in user.
- OTP counters live in server memory and reset when the server restarts or sleeps.
- No rate limiting or `helmet` yet. No automatic tests in the repo.
- Admin password change, settings save and CSV export have no backend address yet.

## 14. Version history

| Version | What changed |
|---------|--------------|
| v1 | Base API: auth, users, rescues, donations, feeding |
| v2 | OTP routes and admin panel support |
| v3 / v4 | Community wall API, city, user search, disable user |
| v5 | Stories with Cloudinary, secure delete, `activeUser` check |
| v5.1 | Login OTP checked by the backend (real token) |
| v5.2 | Google login, MSG91 and WhatsApp delivery, admin OTP rule, public config |
