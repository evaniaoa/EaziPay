# Professional Point of Sale (POS) System

A complete, production-ready POS system built with Node.js, Express, SQLite, and vanilla JavaScript. Features a clean, professional interface with all essential retail management capabilities.

## 🎯 Features

### 1. **POS Checkout Module**
- Real-time shopping cart with product search
- Barcode scanning support
- Multiple payment methods (Cash, Card, Mobile Money, Split Payment)
- Automatic tax calculation (15%)
- Discount application
- Instant receipt generation and printing

### 2. **Product Management**
- Add, edit, delete products
- Categorize products
- Barcode management
- Stock tracking
- Cost price and selling price management
- Supplier information

### 3. **Inventory Management**
- Real-time stock updates
- Low stock alerts
- Automatic inventory deduction on sales
- Stock adjustment capabilities

### 4. **Sales Processing**
- Complete transaction logging
- Multiple payment methods
- Transaction history
- Sales reports
- Receipt generation and printing

### 5. **Customer Management**
- Register and manage customers
- Track purchase history
- Loyalty points system
- Customer search functionality

### 6. **Reports & Analytics**
- Daily sales reports
- Product performance reports
- Low stock alerts
- Cashier performance tracking
- Sales history

### 7. **User Authentication & Security**
- Role-based access control (Admin, Manager, Cashier)
- Password encryption
- Secure login system
- Session management

### 8. **Database System**
- SQLite for reliable data storage
- Automatic database initialization
- Backup capabilities

## 💻 System Requirements

- **OS**: Windows 10 or later
- **Node.js**: Version 18 or later (https://nodejs.org/)
- **VS Code**: Latest version (https://code.visualstudio.com/)
- **Browser**: Chrome, Firefox, Edge, or Safari

## 🚀 Installation & Setup

### Step 1: Install Node.js
1. Download from https://nodejs.org/
2. Choose LTS version
3. Run installer and follow prompts
4. Check installation: Open Command Prompt and run:
   ```
   node --version
   npm --version
   ```

### Step 2: Set Up Project

1. **Create project folder** in a convenient location (e.g., `C:\Users\YourName\Desktop\POS-System`)

2. **Download all files** from the generated files above into this folder

3. **Open in VS Code**:
   - Open VS Code
   - File → Open Folder
   - Select your POS-System folder

4. **Open Terminal in VS Code**:
   - Ctrl + ` (backtick)
   - Or View → Terminal

### Step 3: Install Dependencies

In the VS Code terminal, run:

```bash
npm install
```

This will install:
- Express (web framework)
- SQLite3 (database)
- bcryptjs (password encryption)
- jsonwebtoken (authentication)
- cors (cross-origin resource sharing)
- body-parser (request parsing)

### Step 4: Configure Environment Variables

Create a `.env` file in the project root and set:

```bash
PORT=3003
JWT_SECRET=your-secret-key-change-in-production
PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=
```

Set `PAYSTACK_SECRET_KEY` and `PAYSTACK_PUBLIC_KEY` to your real keys from the Paystack dashboard, then restart the server.

### Step 5: Start the Server

In terminal, run:

```bash
npm start
```

You should see:
```
Connected to SQLite database
Database initialized successfully
EaziPay server running on http://localhost:3003
```

### Step 6: Access the Application

1. Open your browser
2. Go to: **http://localhost:3003**
3. Login with:
   - **Username**: `admin`
   - **Password**: `admin123`
   - **Username**: `manager1`
   - **Password**: `manager123`

## 📁 Project Structure

```
POS-System/
├── server.js                 # Server bootstrap
├── src/                      # Backend modules
│   ├── app.js                # Express app wiring
│   ├── config/env.js         # Environment config
│   ├── db/index.js           # DB helpers + initialization
│   ├── middleware/auth.js    # JWT auth middleware
│   ├── routes/               # API route modules
│   └── services/paystack.js  # Paystack integration helper
├── package.json              # Node.js dependencies
├── .env                      # Sensitive local config
├── pos_system.db             # SQLite database (auto-created)
└── public/                   # Frontend files
   ├── index.html            # Main HTML
   ├── styles.css            # Professional styling
   ├── app.js                # Compatibility entry
   └── js/                   # Frontend modules
```

## 🔧 Key Modules Explained

### Authentication System
- Login page with secure authentication
- Default admin user for initial setup
- JWT token-based session management
- Role-based access control

### Product Management
- Full CRUD operations
- Barcode scanning support
- Inventory tracking
- Multi-category support

### Sales Processing
- Add items to cart
- Calculate totals with tax
- Apply discounts
- Process payments
- Generate receipts

### Reporting
- Daily sales analytics
- Product performance metrics
- Low stock alerts
- Sales history

## 🎨 Interface Features

- **Clean, professional design** with modern aesthetics
- **Responsive layout** - works on different screen sizes
- **Dark-optimized colors** for retail environment
- **Intuitive navigation** with sidebar menu
- **Real-time updates** for inventory and sales
- **Professional receipt printing**

## 💾 Database Tables

### users
- User authentication and role management

### products
- Product catalog with pricing and stock

### customers
- Customer information and purchase history

### sales
- Transaction records

### sales_items
- Individual items in each transaction

### inventory
- Stock tracking and low-stock alerts

### payments
- Payment method and confirmation records

## 🔐 Security Features

- Password hashing with bcryptjs
- JWT token authentication
- Role-based access control
- Transaction logging
- Secure session management

## 📝 Usage Tips

### Quick POS Checkout
1. Scan barcode or search for product in the "Scan barcode" field
2. Products auto-add to cart
3. Adjust quantities as needed
4. Select customer (optional)
5. Choose payment method
6. Enter amount paid
7. Click "Complete Payment"
8. Print receipt

### Adding Products
1. Go to Products page
2. Click "+ Add Product"
3. Fill in product details
4. Set price and quantity
5. Save

### Viewing Reports
1. Go to Reports page
2. View daily sales, top products, low stock alerts
3. Monitor recent sales

### Managing Customers
1. Go to Customers page
2. Click "+ Add Customer"
3. Enter customer information
4. Track loyalty points and purchases

## 🐛 Troubleshooting

### "npm command not found"
- Node.js not installed properly
- Restart VS Code and Command Prompt
- Check System Environment Variables

### "Port already in use"
- Another application is using your configured port
- Change PORT in `.env` to another port (for example 3004)
- Or close the conflicting application

### "Cannot find module"
- Dependencies not installed
- Run `npm install` again
- Delete `node_modules` folder and run `npm install`

### Database not found
- Server will auto-create database on first run
- Check file permissions in project folder
- Ensure folder is not read-only

### Login fails
- Wait for database initialization
- Check browser console for errors (F12)
- Try admin/admin123 credentials

## 🔄 Development Features

### Dev Mode
Watch for file changes automatically:
```bash
npm run dev
```

### API Endpoints

**Authentication**
- POST `/api/auth/login` - Login
- POST `/api/auth/register` - Register user

**Products**
- GET `/api/products` - List all
- POST `/api/products` - Add new
- PUT `/api/products/:id` - Update
- DELETE `/api/products/:id` - Delete
- GET `/api/products/search/:query` - Search

**Sales**
- POST `/api/sales` - Complete sale
- GET `/api/sales` - List sales
- GET `/api/sales/:id` - Get details

**Customers**
- GET `/api/customers` - List all
- POST `/api/customers` - Add new

**Reports**
- GET `/api/reports/daily-sales` - Daily stats
- GET `/api/reports/product-sales` - Product performance
- GET `/api/reports/inventory` - Low stock alerts

## 📊 Sample Data

Add test products through the interface:
1. Laptop - GH₵2,499.99
2. Mouse - GH₵49.99
3. Keyboard - GH₵99.99
4. Monitor - GH₵799.99
5. USB Cable - GH₵9.99

## 🎓 Learning Resources

### Understanding the Code
- **server.js**: Server startup/bootstrap only
- **src/**: Backend routes, middleware, services, and DB modules
- **public/js/**: Frontend interactivity and API calls
- **styles.css**: UI design and layouts
- **index.html**: Page structure

### Next Steps
- Customize branding
- Add receipt logo
- Integrate payment gateway
- Add more reports
- Customize user roles

## 🚀 Production Deployment

For deployment to a server:

1. Update JWT_SECRET in `.env`
2. Configure database path for your server
3. Set up SSL certificates
4. Configure CORS for your domain
5. Use process manager like PM2
6. Set up automated backups

## 📞 Support

For issues or questions:
1. Check the troubleshooting section
2. Review browser console (F12) for errors
3. Check server terminal for error messages
4. Verify all files are in correct locations

## 📜 License

This POS system is provided as-is for educational and commercial use.

## ✨ Features Implemented

✅ User authentication with roles  
✅ Complete product management  
✅ Real-time inventory tracking  
✅ POS checkout with cart  
✅ Multiple payment methods  
✅ Customer management  
✅ Receipt generation & printing  
✅ Sales reporting  
✅ Low stock alerts  
✅ Discount application  
✅ Tax calculation  
✅ Barcode support  
✅ Professional UI design  
✅ SQLite database  
✅ Secure password encryption  

## 🎉 You're All Set!

Your professional POS system is ready to use. Start managing your retail operations efficiently!

Happy selling! 🛒
