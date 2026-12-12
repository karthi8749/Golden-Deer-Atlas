# Golden Deer Atlas — Personal Business Research, Analysis & Intelligence Workspace

Golden Deer Atlas is a clean, flexible, user-controlled Business Research & Knowledge Workspace designed for export research (starting with **Cocopeat**, expandable to any future product like Coir Fibre, Spices, Charcoal, Agricultural, or Industrial goods).

## Key Features
- **Complete User Control:** Zero forced forms, zero auto-created categories, zero fake statistics. Optional suggestions appear as click-to-add chips only.
- **Product → Category → Research Drill-Down:** Click any product (like **Cocopeat**) from the Dashboard to see its categories, then click a category to open or add flexible research boxes, custom fields, website links, images, and documents.
- **Continue Research (Exact Resume):** Automatically remembers where you stopped alongside your pending questions and next planned action.
- **Miro-Style Visual Canvas:** Pan/zoom 2D research board with draggable cards (boxes, notes, photos, links, questions, decisions) and labeled connecting arrows.
- **Timeline & Old-vs-New Comparison:** Save revision snapshots and compare earlier assumptions side-by-side against newly discovered information.
- **Laptop ↔ Mobile Two-Way GitHub Sync:** Click **Upload to GitHub** on your laptop to save all research + uploaded images/docs to a GitHub repository, then tap **Refresh from GitHub** on your mobile phone (and vice versa!).
- **PWA + Mobile-Optimized UI:** Installable to your mobile home screen using the untouched Golden Deer logo on a crisp white background.

---

## Run Locally on Your PC

```bash
npm install
npm run dev
```

Then open the URL printed in your terminal (usually `http://localhost:5173`).

---

## Upload to GitHub & Host on GitHub Pages (Free Web + Mobile Access)

1. Create a GitHub repository (for example `golden-deer`) and push this project to `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial Golden Deer Atlas workspace"
   git branch -M main
   git remote add origin https://github.com/karthi8749/Golden-Deer-Atlas.git
   git push -u origin main
   ```
2. On GitHub, open your repository **Settings → Pages**:
   - Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow will automatically build and publish your app to `https://karthi8749.github.io/Golden-Deer-Atlas/`.
4. Open that URL on both your **Laptop** and **Mobile** (you can also tap **"Add to Home Screen"** on Android/iOS to install Golden Deer Atlas with the white-background Golden Deer logo icon!).

---

## Setup Two-Way Sync Between Laptop & Mobile

1. Create a **Private** GitHub repository (e.g., `golden-deer-data`) so your personal supplier quotes, links, and research stay private.
2. Create a GitHub Fine-grained Personal Access Token at `https://github.com/settings/personal-access-tokens/new`:
   - Select **Only select repositories** → pick `golden-deer-data`.
   - Under **Permissions → Repository permissions → Contents**, select **Read and write**.
3. Inside Golden Deer (on your Laptop and on your Mobile), click **Upload to GitHub / GitHub Sync**, enter your GitHub username, `golden-deer-data`, and your token, then click **Test & Save Connection**.
4. Now:
   - Research on **Laptop** → click **Upload to GitHub**.
   - Open on **Mobile** → tap **Sync → Refresh from GitHub** → everything appears!
   - Add notes or photos on **Mobile** → tap **Upload to GitHub** → click **Refresh from GitHub** on **Laptop**!
