# Padma Home Food

A modern, static restaurant ordering website designed to run completely serverless on GitHub Pages, utilizing Google Sheets as a backend database.

## Features
- Fully responsive HTML/CSS/JS frontend (No frameworks).
- Loads menu dynamically from a JSON file.
- Shopping cart with quantity controls.
- Order submission via Google Apps Script.

## Setup Instructions

### 1. Create the Database (Google Sheet)
1. Open [Google Sheets](https://sheets.google.com) and create a new blank spreadsheet.
2. Name it "PadmaOrders" (or anything you like).
3. In the first row, create the following headers in columns A through G:
   - Date
   - Name
   - Phone
   - Pickup Time
   - Items
   - Total Price
   - Notes

### 2. Deploy Google Apps Script
1. In your Google Sheet, click **Extensions > Apps Script**.
2. Delete any code in `Code.gs` and copy-paste the contents of `google-apps-script.js` from this project.
3. Click the **Save** icon.
4. Click **Deploy > New deployment**.
5. Click the gear icon next to "Select type" and choose **Web app**.
6. Set the configuration to:
   - **Description**: Initial Release
   - **Execute as**: Me
   - **Who has access**: Anyone
7. Click **Deploy**. (You may need to authorize the script to access your Google Account).
8. Copy the **Web App URL** provided after deployment.

### 3. Connect the Frontend
1. Open `script.js` in your code editor.
2. Find the constant `APPS_SCRIPT_URL` at the top of the file.
3. Replace the placeholder with the Web App URL you copied in the previous step.
```javascript
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/YOUR_ACTUAL_ID/exec";
```

### 4. Publish to GitHub Pages
1. Push this code repository to your GitHub account.
2. In your repository on GitHub, go to **Settings**.
3. Navigate to the **Pages** section on the left sidebar.
4. Under **Source**, select `Deploy from a branch`.
5. Under **Branch**, select `main` (or `master`) and `/ (root)` folder.
6. Click **Save**.
7. Wait a couple of minutes, and your site will be live at `https://yourusername.github.io/your-repo-name`.

## Modifying the Menu
To update the food items or prices, simply edit the `menu.json` file. The website will automatically reflect the changes on reload.
