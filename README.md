# Oxygen Portfolio — Responsive Progressive Web App (PWA)

**Oxygen Portfolio** is a production-ready, installable Progressive Web Application (PWA) built with React, TypeScript, Vite, Tailwind CSS, Recharts, Supabase PostgreSQL (with Row Level Security), and GitHub Actions. It reproduces the complete Oxygen Portfolio Android experience—including investment asset allocation, unlimited bank accounts, per-bank **Oxygen Emergency Cash Reserves** (strictly separated from investment assets with zero double-counting), immutable Month-over-Month (MOM) & Year-over-Year (YOY) history, and A4 PDF reports with charts.

---

## What Is Included in This Repository

| Component | Location | Purpose |
| :--- | :--- | :--- |
| React + TypeScript PWA Source | `src/` | All 9 modules: Dashboard, Portfolio, Asset Management, Bank Accounts, Oxygen Management, Transactions, History, Reports, Settings |
| Financial Calculation Engine | `src/lib/finance.ts` | Exact integer-paise arithmetic, Indian Rupee (`₹1,00,000.00`) formatting, Oxygen reserve split, zero double-counting |
| Automated Calculation Tests | `src/lib/__tests__/finance.test.ts` | Vitest suite automatically executed on every GitHub commit |
| A4 PDF & CSV Reporting | `src/lib/pdfReport.ts`, `src/lib/csvExport.ts` | Native A4 PDF reports with embedded doughnut & bar charts + CSV/JSON exports |
| Supabase Database Schema | `supabase/schema.sql` & `supabase/migrations/` | All 10 PostgreSQL tables (`NUMERIC` money types), RLS policies, Oxygen sync triggers, atomic bank transfer RPC |
| Automated GitHub Deployment | `.github/workflows/deploy.yml` | Automatic install → TypeScript check → Financial tests → Build → GitHub Pages deploy |
| PWA Icons & Manifest | `public/icons/`, `vite.config.ts` | Installable full-screen app on Android, iPhone, iPad, tablets, laptops & desktops |

---

## Part 1 — Set Up Your Free Supabase Database (5 Minutes, No Coding)

1. Go to **[supabase.com](https://supabase.com)** and click **Start your project** (sign in with GitHub or email).
2. Click **New project**, choose your organization, and enter:
   - **Name:** `oxygen-portfolio`
   - **Database Password:** Create a strong password and save it safely in a notebook/password manager.
   - **Region:** Choose **Mumbai (ap-south-1)** (closest to India) or your nearest region.
   - **Pricing Plan:** **Free ($0/month)**.
3. Click **Create new project** and wait ~2 minutes for provisioning to finish.
4. In the left sidebar, click **SQL Editor** → **+ New query**.
5. On your computer, open **`supabase/schema.sql`** from the unzipped project folder, select all text (`Ctrl+A` / `Cmd+A`), copy it (`Ctrl+C`), and paste it into the Supabase SQL Editor.
6. Click the green **Run** button (bottom right). You should see **Success. No rows returned**.
   - This creates all 10 tables (`users`, `portfolios`, `asset_categories`, `portfolio_allocations`, `bank_accounts`, `oxygen_reserves`, `transactions`, `portfolio_snapshots`, `bank_balance_snapshots`, `application_settings`), enables strict Row Level Security (RLS), and installs the atomic bank transfer function.
7. Now get your two public connection values:
   - In the left sidebar, click **Project Settings** (gear icon at bottom) → **API**.
   - Copy **Project URL** (looks like `https://abcdefghijkl.supabase.co`).
   - Copy **`anon` `public`** key (under *Project API keys*).
   - **SECURITY RULE:** Never copy or share the `service_role` secret key! Only the `anon public` key is used in the frontend.

---

## Part 2 — Upload to GitHub & Enable Automatic Deployment (5 Minutes)

1. **Unzip** `OxygenPortfolio_PWA_Project.zip` to a folder on your computer.
2. Go to **[github.com](https://github.com)** and sign in (or create a free account).
3. Click the **+** icon (top-right) → **New repository**.
4. Enter Repository name: **`oxygen-portfolio`**.
   - **Important Note on GitHub Free Account & Pages:** On a GitHub Free account, **GitHub Pages** hosting is free for **Public** repositories (source code is public, while your personal financial data stays 100% private and encrypted inside your Supabase database protected by Row Level Security and your login password). If you want the repository itself to be **Private**, GitHub Pages requires GitHub Pro—or you can keep the repo **Private** and connect it to **Cloudflare Pages** or **Vercel** (both offer free static hosting for private GitHub repos).
5. Click **Create repository**.
6. On the new repository page, click **uploading an existing file**.
7. Drag and drop **all files and folders** from inside the unzipped `oxygen-portfolio-pwa` folder (including `.github`, `.env.example`, `.gitignore`, `public`, `src`, `supabase`, `index.html`, `package.json`, `vite.config.ts`, etc.) into the browser upload box.
8. Scroll down and click **Commit changes**.
9. Add your Supabase keys safely as GitHub Secrets:
   - Click the **Settings** tab at the top of your repository.
   - In the left sidebar, click **Secrets and variables** → **Actions**.
   - Click **New repository secret**:
     - Name: `VITE_SUPABASE_URL` → Value: paste your Supabase **Project URL** → click **Add secret**.
   - Click **New repository secret** again:
     - Name: `VITE_SUPABASE_ANON_KEY` → Value: paste your Supabase **`anon` `public`** key → click **Add secret**.
10. Enable GitHub Pages:
    - In the left sidebar of repository **Settings**, click **Pages**.
    - Under **Build and deployment → Source**, choose **GitHub Actions**.
11. Trigger and watch your live deployment:
    - Click the **Actions** tab at the top of your repository.
    - Click **Build, Test & Deploy Oxygen Portfolio PWA** → **Run workflow** → **Run workflow**.
    - Wait ~2 minutes. GitHub will automatically:
      1. Install dependencies
      2. Run TypeScript checks (`tsc --noEmit`)
      3. Run all automated financial & Oxygen calculation unit tests (`vitest run`)
      4. Build the production PWA
      5. Verify `dist/index.html` and `dist/manifest.webmanifest`
      6. Deploy to your live HTTPS GitHub Pages URL!
    - When the green checkmark appears, click the live URL shown under the **deploy** job (e.g. `https://<your-username>.github.io/oxygen-portfolio/`).
12. *(Optional for Supabase Auth redirects)* In Supabase → **Authentication** → **URL Configuration**, paste your live GitHub Pages URL into **Site URL** and **Redirect URLs** so password recovery emails return directly to your app.

---

## Part 3 — Install Oxygen Portfolio as an App (PWA)

Once your live HTTPS website opens in your browser:

- **Android Phone / Tablet (Chrome):** Tap the **Install App** button inside the app banner (or tap Chrome's `⋮` menu → **Add to Home screen** → **Install**).
- **iPhone / iPad (Safari):** Open the website in Safari, tap the **Share** button (square with upward arrow), scroll down and tap **Add to Home Screen**, then tap **Add**.
- **Windows / Mac Laptop & Desktop (Chrome or Edge):** Click the **Install** icon (monitor with down arrow) in the right side of the browser address bar, or click **Install Oxygen Portfolio App** inside **Settings**.

---

## Part 4 — Removing Sample Data & Backing Up Your Data

- **Remove Sample Data:** Open **Settings → Data Backup, Recovery & Sample Data** and click **Remove All / Clear Sample Data** (protected by a confirmation dialog). You can then enter your own real bank accounts and investment categories.
- **Monthly Backup Routine:** Because Supabase's free tier does not include automatic daily point-in-time backups, visit **Reports** or **Settings** once a month and click **Download Full JSON Backup** (plus **Export CSV** if you want Excel-compatible spreadsheets).
- **Data Recovery:** To restore a backup on any device or a fresh Supabase account, go to **Settings → Restore from JSON Backup** and select your saved `.json` file.

---

## Part 5 — Free-Tier Limitations (Transparent Summary)

| Service | Free-Tier Allowance | Limitation to Know |
| :--- | :--- | :--- |
| **Supabase Free Tier** | 500 MB PostgreSQL DB, 50,000 monthly active users, Auth + RLS | Free projects pause after **7 days of complete inactivity** (1 click in Supabase resumes them). Automatic daily backups require a paid plan—use the app's built-in **Download Full JSON Backup** monthly. |
| **GitHub Free Account** | Unlimited private repos, 2,000 Actions minutes/month | Free **GitHub Pages** requires a **Public** repo (your financial data is still 100% private in Supabase). For private-repo hosting at $0, connect your private GitHub repo to Cloudflare Pages or Vercel. |
| **Offline PWA Mode** | Cached app shell opens offline | Financial cloud sync requires an internet connection. When offline, the app clearly displays an **Offline Mode** banner and pauses cloud writes so edits across multiple devices never conflict. |

---

## Part 6 — Automatic Future Updates & Maintenance

Every time you want to update Oxygen Portfolio in the future:
1. Upload or edit any file in your GitHub repository and click **Commit changes**.
2. GitHub Actions automatically runs TypeScript checks, all financial unit tests, rebuilds the PWA, and publishes the updated website within ~2 minutes.
3. Installed apps on your phone, tablet, and computer automatically refresh to the latest version the next time they open online—no manual rebuilding or reinstalling required.
