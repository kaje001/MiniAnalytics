# MiniAnalytics - Lightweight Self-Hosted Analytics

> [!IMPORTANT]
> **AI Disclaimer**: This project was generated and developed using AI assistance (Google AI Studio Build).

MiniAnalytics is a minimalist, self-hosted event tracking and analytics platform. It consists of a React-based dashboard for visualization and a single-file PHP/MySQL backend for data storage. It is designed for developers who want a "privacy-first" analytics solution without the overhead of heavy third-party platforms.

---

## 📸 Screenshots

![Dashboard Overview - Main Statistics](https://via.placeholder.com/800x450?text=Placeholder:+Main+Dashboard+Line+Chart)
*Main dashboard showing event trends over time.*

![Argument Distribution - Deep Dive](https://via.placeholder.com/800x450?text=Placeholder:+Bar+Chart+Argument+Breakdown)
*Argument distribution chart for specific event types.*

![Shared View - Secure External Access](https://via.placeholder.com/800x450?text=Placeholder:+Shared+View+Interface)
*The read-only shared view for specific apps.*

---

## 🚀 Features

-   **Multi-App Support**: Track multiple applications from a single dashboard.
-   **Events Over Time**: Interactive line charts with daily aggregation.
-   **Argument Breakdown**: Horizontal bar charts to analyze payload data (e.g., specific level names, error codes).
-   **Secure Sharing**: Generate signed, read-only links for external viewers using HMAC-SHA256.
-   **Password Protected**: Basic hardcoded authentication for the main dashboard.
-   **PHP/MySQL Backend**: Lightweight server implementation compatible with standard shared hosting.
-   **Test Logger**: Integrated UI to send test events directly from the dashboard.

---

## 🛠️ Installation Guide

### 1. Database Setup
1.  Create a MySQL database on your web host.
2.  Run the following SQL to create the events table:
    ```sql
    CREATE TABLE IF NOT EXISTS events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        app VARCHAR(255) NOT NULL DEFAULT 'default',
        type VARCHAR(255) NOT NULL,
        argument TEXT,
        date DATE NOT NULL
    );
    ```

### 2. Backend Configuration
1.  Open `api.php` and update the database credentials:
    ```php
    $db_host = 'localhost';
    $db_name = 'your_db_name';
    $db_user = 'your_username';
    $db_pass = 'your_password';
    ```
2.  Update the `$shared_secret` to a long, random string for secure link generation.

### 3. Frontend Setup
You have two options to get the dashboard running:

#### Option A: Use the Prebuilt Version (Recommended)
1.  Locate the `dist` folder in this repository. 
2.  This folder contains the pre-compiled frontend assets ready for deployment.

#### Option B: Build from Source
1.  Ensure you have [Node.js](https://nodejs.org/) installed.
2.  In the project root, run:
    ```bash
    npm install
    npm run build
    ```
3.  This will generate a new `dist` folder.

### 4. Deployment
1.  Upload the contents of the `dist` folder to your web server's public root (e.g., via FTP).
2.  Upload `api.php` and `.htaccess` to the same root directory.
3.  Access your domain in a browser.

---

## 🔒 Security & Password

The dashboard is protected by a simple password check. To change the default password:

1.  Open `src/App.tsx`.
2.  Locate the line: `const APP_PASSWORD = '...';` (around line 65).
3.  Replace the value with your desired password.
4.  **Note**: Changing the password requires you to **rebuild the project** (see "Option B: Build from Source") and re-upload the new `dist` folder to your server.

#### Option B.2: Direct Manual Edit (Advanced)
If you cannot run `npm build`, you can search for the password string (e.g., `app_password_here`) inside the `.js` files in the `dist/assets` folder using a text editor and replace it manually. **Important**: The new password must be the exact same length as the old one for this to work reliably without breaking the file structure, or you must be very careful with character indexing.

### ⚠️ Security & Privacy Warning
**IMPORTANT**: This tool is designed for tracking **anonymous usage data only**. Do NOT use it to collect Personally Identifiable Information (PII) such as names, email addresses, or phone numbers.

**Security Design Choice**:
This dashboard uses client-side password verification. This approach was intentionally chosen to prioritize **ease of use, portability, and zero-configuration deployment** on standard PHP/MySQL shared hosting environments. 

Because the password check happens in the browser logic, a technically savvy user could identify the password by inspecting the JavaScript source files. This provides effective protection against casual visitors and automated bots, but it is **not** a "bank-grade" security solution. We recommend using this tool only for non-sensitive, aggregated metrics.

---

## 📂 Integration Guide

To track events from your own applications, send a simple JSON POST request:

**Endpoint**: `https://your-domain.com/api/events`  
**Method**: `POST`  
**Body**:
```json
{
  "app": "my-cool-app",
  "type": "button_click",
  "argument": "signup_primary"
}
```

---

## ⚖️ License
This project is open-source and free to use under the GLP_3.0 License.
