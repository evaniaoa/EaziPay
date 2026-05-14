# 🚀 QUICK START GUIDE - POS System

## ⚡ 5-Minute Setup

### Prerequisites
- Windows 10+
- Node.js 18+ (https://nodejs.org/en/)
- VS Code (https://code.visualstudio.com/)

---

## Step-by-Step Setup

### 1️⃣ Verify Node.js Installation

Open Command Prompt and verify:
```bash
node --version
npm --version
```

Should show version numbers like v18.0.0 and 9.0.0

### 2️⃣ Navigate to Project Folder

In VS Code Terminal (Ctrl + `):
```bash
cd path\to\your\project
```

### 3️⃣ Install Dependencies

```bash
npm install
```

Wait for installation to complete (usually 2-3 minutes)

### 4️⃣ Configure Environment

Create `.env` in the project root and set:

```bash
PORT=3003
JWT_SECRET=your-secret-key-change-in-production
PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=
```

### 5️⃣ Start Server

```bash
npm start
```

You should see:
```
Connected to SQLite database
Database initialized successfully
EaziPay server running on http://localhost:3003
```

### 6️⃣ Open in Browser

Navigate to: **http://localhost:3003**

### 6️⃣ Login

Default credentials:
- Username: `admin`
- Password: `admin123`
- Username: `manager1`
- Password: `manager123`

---

## 📋 What You Get

| Feature | Status |
|---------|--------|
| User Authentication | ✅ Ready |
| Product Management | ✅ Ready |
| POS Checkout | ✅ Ready |
| Inventory Tracking | ✅ Ready |
| Sales Reporting | ✅ Ready |
| Customer Management | ✅ Ready |
| Receipt Printing | ✅ Ready |
| Professional UI | ✅ Ready |

---

## 🎯 First Steps

### Add Your First Product
1. Click "Products" in sidebar
2. Click "+ Add Product"
3. Fill in details
4. Click "Save Product"

### Process Your First Sale
1. Click "POS Checkout"
2. Scan/search for a product
3. Adjust quantity
4. Click "Complete Payment"
5. Print receipt

### View Reports
1. Click "Reports"
2. See daily sales, top products, low stock alerts

---

## 🆘 Quick Fixes

### Server won't start?
```bash
# Clear node modules
rmdir node_modules /s
npm install
npm start
```

### Port already in use?
- Edit `.env` and change `PORT=3003` to another port (for example `PORT=3004`)
- Save and restart

### Database reset needed?
- Close server
- Delete `pos_system.db`
- Restart server (auto-recreates)

---

## 📞 Common Commands

| Action | Command |
|--------|---------|
| Start server | `npm start` |
| Dev mode (auto-reload) | `npm run dev` |
| Stop server | `Ctrl + C` |
| Update dependencies | `npm update` |

---

## 🎨 Customization

### Change Company Name
File: `public/index.html`
Line: `<h1>POS System</h1>`
Change to your company name

### Change Default Currency
File: `public/app.js`
Replace all `GH₵` with your currency symbol

### Change Admin Password
1. Clear database (delete `pos_system.db`)
2. Restart server
3. New admin account will be created

---

## 📚 File Overview

```
├── server.js          ← Backend bootstrap
├── src/               ← Backend modules (routes, db, config)
├── public/
│   ├── index.html     ← UI structure
│   ├── styles.css     ← Professional styling
│   └── js/            ← Frontend modules
├── .env               ← Sensitive local config
└── pos_system.db      ← Database (auto-created)
```

---

## ✅ Testing Checklist

After setup, test:
- [ ] Login with admin/admin123
- [ ] Add a product
- [ ] Add to cart
- [ ] Scan barcode (or search)
- [ ] Complete payment
- [ ] Print receipt
- [ ] View reports
- [ ] Add customer

---

## 🎉 You're Ready!

Your POS system is now running. Start using it to manage your retail operations!

### Next: Read full README.md for advanced features

---

## 🆘 Still Having Issues?

1. Check server terminal for error messages
2. Open browser developer console (F12)
3. Verify all files are in project folder
4. Restart VS Code and terminal
5. Check Node.js installation again

**Happy selling!** 🛒✨
