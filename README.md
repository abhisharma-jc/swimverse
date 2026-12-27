# SWIMVERSE

A social network and performance log for swimmers, built from the SWIMVERSE concept document.
Next.js (React, TypeScript) on PostgreSQL.

## Run it
1. Install Node.js 22 or newer from https://nodejs.org
2. Open a terminal in this folder:

       npm install
       npm run build
       npm start

3. Open http://localhost:3000 and create an account.

While changing code, use `npm run dev` instead. `npm test` checks the swimming calculations.

## Database
With no settings, an embedded PostgreSQL (PGlite) stores everything in `.data/`. Back up that folder.
To use a PostgreSQL server, copy `.env.example` to `.env.local` and set `DATABASE_URL`.
Tables are created on first start. Data does not move automatically from `.data/` to a server.

## Admin and password resets
- Set `ADMIN_EMAIL`, then register that email yourself **before** inviting anyone. That account sees Moderation.
- No email service is connected. A reset request prints a link in the server terminal; send it to the person.
  Set `SITE_URL` so the link has the right address.

## Deploy on Render
`render.yaml` describes the web service and its PostgreSQL database.
1. In the Render dashboard choose **New > Blueprint** and pick this repository.
2. Enter `ADMIN_EMAIL` when asked, then apply.
3. Open the site and register that email straight away.

Render's free database expires 30 days after it is created and has no backups. Upgrade it before real people rely on it.
Password reset links are printed in the web service's logs.

## Before putting it on the internet
- Use a hosted PostgreSQL database and HTTPS, and set `SECURE_COOKIES=1`.
- Connect an email service for verification and password resets.
- Photos are stored in the database. Move them to file storage before there are many of them.
- Sign-up limits, automated backups and a reviewed privacy policy are still needed.
- The 18+ check relies on the date of birth people type.

## Concept coverage
Built: accounts and profiles, feed, photo and text posts, comments and replies, likes, saves, follow requests,
privacy settings, blocking and reporting, swim logging with sets and splits, CSV import, personal bests and
share cards, dashboards and comparison, rule-based insights, explore, clubs and communities, challenges and
leaderboards, direct messages, notifications, data export, account deletion.

Not built yet: video, email verification, Google and Apple sign-in, watch and fitness-service sync,
AI and video analysis, coach dashboard, under-18 accounts, custom lap-by-lap timing from devices.

The earlier prototype (`index.html` and its files, one folder up) is unchanged.
