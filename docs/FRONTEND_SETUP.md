# 🎨 Setup Guide - Frontend (Website)

**This is the beautiful interface people see and use!**

---

## 📋 Prerequisites

Before starting, make sure:
- ✅ Backend is installed (see BACKEND_SETUP.md)
- ✅ You have Node.js installed
- ✅ VS Code is open

---

## 🔧 STEP 1: Install Frontend Dependencies

### What This Does
Downloads all tools needed to build and run the website.

### How To Do It:

1. **Open New Terminal** (while backend terminal is still running)
   - Press `Ctrl + Shift + Backtick` (opens second terminal)
   - Or click `+` button on terminal tab

2. **Go to Frontend Folder**
   ```
   cd frontend
   ```

3. **Install Dependencies**
   ```
   npm install
   ```
   This takes 2-3 minutes (React is big!)

### What You Should See
- Many packages downloading
- At end: `added XX packages` message

---

## ⚙️ STEP 2: Setup Environment File

1. **Open** `frontend/.env.example`
2. **Create new file** named `.env` in frontend folder
3. **Copy content**:
   ```
   REACT_APP_API_URL=http://localhost:5000
   REACT_APP_API_TIMEOUT=10000
   ```

4. **Save** (Ctrl + S)

---

## ▶️ STEP 3: Start Frontend Server

In your frontend terminal (the second one you opened):

```
npm start
```

### What You Should See

Browser opens automatically showing:
- "Nexious PassChain" header
- Welcome message
- Loading indicator

**SUCCESS!** Frontend is running! 🎉

---

## 🧪 STEP 4: Check Everything Works

### Backend Running?
- Check first terminal: Shows "Server running on: http://localhost:5000"

### Frontend Running?
- Browser should have opened automatically
- Or go to: http://localhost:3000

### Both Working Together?
- You should see the Nexious PassChain interface
- No error messages in browser console

---

## 📁 Frontend Folder Structure

```
frontend/
├── public/              # Static files (images, HTML)
│   └── index.html      # Main HTML page
├── src/                # Your code lives here
│   ├── components/     # Reusable parts (buttons, forms)
│   ├── pages/          # Full pages (Login, Dashboard)
│   ├── utils/          # Helper functions
│   ├── App.js          # Main app file
│   ├── App.css         # Styling
│   └── index.js        # Entry point
├── package.json        # Dependencies list
└── .env                # Secret configuration
```

---

## 🎨 Understanding Frontend Structure

### What Each Folder Does:

**components/**
- Reusable pieces like buttons, forms
- Example: `PasswordCard.js` shows one password

**pages/**
- Full pages like login, dashboard
- Example: `Dashboard.js` shows all passwords

**utils/**
- Helper functions for repeating tasks
- Example: `encryption.js` encrypts passwords

**App.js**
- The main app file
- Controls what page to show

---

## 🐛 Troubleshooting

### Problem: Browser shows blank page
**Solution**: 
- Check terminal for error messages
- Press Ctrl + R to refresh browser
- Check browser console (F12 key) for errors

### Problem: "Cannot reach backend" error
**Solution**:
- Make sure backend terminal shows "Server running"
- Check `.env` file has correct API_URL
- Restart both servers

### Problem: "npm: command not found"
**Solution**:
- Node.js not installed
- Restart VS Code after installing Node

### Problem: Port 3000 already in use
**Solution**:
```
npm start -- --port 3001
```
This uses port 3001 instead

---

## 🔄 Running Both Backend & Frontend

**Terminal 1** (Backend):
```
cd backend
npm start
```
Should show: "Server running on: http://localhost:5000"

**Terminal 2** (Frontend):
```
cd frontend
npm start
```
Should open browser automatically

Now both are talking to each other! 🚀

---

## 📚 Terminology Explained

- **React**: Framework to build websites
- **npm start**: Runs development server
- **localhost:3000**: Your website address (local)
- **Component**: Reusable piece of UI
- **CSS**: Makes things look pretty
- **Jsx**: Mix of HTML and JavaScript

---

## 🎯 What's Built Now?

✅ Basic frontend structure
✅ Nice styling with colors
✅ Ready for login page
❌ Not connected to backend yet (we'll do that next)
❌ No actual password saving yet (will add in Week 1)

---

## 📝 Next Steps

1. Create Login page
2. Create Register page
3. Connect to backend API
4. Create Dashboard page
5. Add password save/view features

---

**Frontend is ready! Let's start building the actual features!** 🚀

See DEVELOPMENT_GUIDE.md for next steps.
