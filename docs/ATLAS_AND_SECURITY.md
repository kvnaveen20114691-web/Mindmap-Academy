# MongoDB Atlas Setup & Security Checklist

This guide walks the team through configuring **MongoDB Atlas** for MindMap Academy and preparing a clean, secure **GitHub / submission ZIP** without leaking credentials.

---

## 1. Step-by-Step MongoDB Atlas Configuration

1. **Create a Project & Cluster**
   - Sign in to [MongoDB Atlas](https://cloud.mongodb.com/).
   - Create a project (e.g., `MindMap-Academy`).
   - Click **Build a Database**, select the **M0 Free** tier, choose a nearby cloud region, and wait 2–5 minutes for provisioning.

2. **Create a Restricted Database User (Least Privilege)**
   - Go to **Security -> Database Access -> + Add New Database User**.
   - Select **Password** authentication.
   - Create a dedicated application user (e.g., `mindmap_app`) with a strong generated password.
   - Under **Database User Privileges -> Built-in Role** (or **Specific Privileges**), grant **`readWrite`** on **`mindmap_academy`** (do **not** grant Atlas Admin or `dbAdminAnyDatabase` to the application user).

3. **Configure Network Access**
   - Go to **Security -> Network Access -> + Add IP Address**.
   - Add each team member's current IP address, **or** select **Allow Access from Anywhere** (`0.0.0.0/0`) during active team development/demo when ISP IPs rotate dynamically.
   - Wait until the entry status is **Active** (30–60 seconds).

4. **Retrieve the Connection String**
   - Go to **Database -> Connect -> Drivers -> Node.js**.
   - Copy the `mongodb+srv://...` URI.
   - Insert `/mindmap_academy` before `?retryWrites=true&w=majority`.
   - URL-encode special characters in the password (`@` -> `%40`, `#` -> `%23`, `:` -> `%3A`).

5. **Configure Local `.env`**
   - Copy `.env.example` to `.env`:
     ```powershell
     Copy-Item .env.example .env
     ```
   - Set `MONGO_URI` and a strong 64+ character `JWT_SECRET` in `.env`.

---

## 2. Pre-Submission & GitHub Security Checklist

Before sharing a ZIP or pushing to GitHub:

1. **Never include `.env` in Git or distribution ZIPs.** Only commit/share `.env.example` with placeholder values.
2. **Rotate credentials** if `.env` was ever accidentally shared or zipped (change the Atlas DB user password and generate a new `JWT_SECRET`).
3. **Exclude generated/heavy directories** from source ZIPs:
   - `node_modules/`
   - `client/node_modules/`
   - `client/dist/`
   - `src/uploads/*` (keep only `src/uploads/.gitkeep`)
4. **Keep `package-lock.json` and `client/package-lock.json`** so teammates and evaluators can install exact tested versions with:
   ```powershell
   npm ci
   npm --prefix client ci
   ```
