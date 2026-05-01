# 🚀 Setup Guide - Backend (Server)

**Don't worry if you don't understand everything - just follow the steps!**

---

## 📋 What You Need

You already have:
- ✅ Node.js (installed earlier)
- ✅ VS Code (editor)
- ✅ Git (for tracking changes)

You need:
- MongoDB (database - I'll explain how to set up)

---

## 🔧 STEP 1: Install Backend Dependencies

### What This Does
Downloads and installs all the tools/packages your backend needs to run.

### How To Do It:

1. **Open Terminal in VS Code**
   - Press `Ctrl + Backtick` (or use View → Terminal)
   - Or use the integrated terminal at bottom

2. **Go to Backend Folder**
   ```
   cd backend
   ```
   This tells computer to go into the backend folder

3. **Install Dependencies**
   ```
   npm install
   ```
   This downloads all required packages (may take 2-3 minutes)

### What You Should See
- Text scrolling with package downloads
- At the end: `added XX packages` message
- A new folder called `node_modules` appears (has all the tools)

---

## 🗄️ STEP 2: Setup Database (MongoDB)

### What This Does
Creates a safe place to store all encrypted passwords.

### Option A: Local MongoDB (On Your Computer)

1. **Download MongoDB Community Edition**
   - Visit: https://www.mongodb.com/try/download/community
   - Download for Windows
   - Run installer, choose "Complete" installation
   - Keep all defaults

2. **Test MongoDB Installation**
   In terminal, type:
   ```
   mongod --version
   ```
   Should show version number if installed correctly

### Option B: MongoDB Cloud (Online - Easier)

1. **Go to**: https://www.mongodb.com/cloud/atlas
2. **Create free account** (easier option)
3. **Create a cluster** (button says "Build a Database")
4. **Choose "Free" tier**
5. **Copy connection string** - it will look like:
   ```
   mongodb+srv://username:password@cluster.mongodb.net/nexious_passchain
   ```

---

## ⚙️ STEP 3: Setup Environment Variables

**What are Environment Variables?**
- Secret settings your app uses
- Passwords, keys, configuration
- NOT shared in public (super private!)

### How To Do It:

1. **In Backend Folder**, create a file named `.env`
   - Open `.env.example` in VS Code
   - Copy everything
   - Create new file: `.env` (right-click in backend folder → New File)
   - Paste content

2. **Edit `.env` file with YOUR details**:
   ```
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/nexious_passchain
   JWT_SECRET=your_super_secret_key_change_this_12345
   ENCRYPTION_KEY=your_32_character_encryption_key_1234567890
   ```

3. **Save the file** (Ctrl + S)

**IMPORTANT**: Never share `.env` file with anyone! It has your secrets.

---

## ✅ STEP 4: Start the Backend Server

In terminal (make sure you're in `backend` folder):

```
npm start
```

### What You Should See
```
╔════════════════════════════════════════════╗
║   Nexious PassChain Backend Started 🔐    ║
║   Server running on: http://localhost:5000║
║   Environment: development                 ║
╚════════════════════════════════════════════╝
```

**SUCCESS!** Your backend is running! 🎉

### To Stop Server
Press `Ctrl + C` in terminal

---

## 🧪 STEP 5: Test Backend is Working

1. **Open Browser**
2. **Go to**: http://localhost:5000

You should see:
```json
{
  "message": "Welcome to Nexious PassChain Backend API",
  "version": "0.1.0",
  "status": "Running 🚀",
  "timestamp": "2026-04-16T..."
}
```

If you see this, **BACKEND IS WORKING!** ✅

---

## 🐛 Troubleshooting

### Problem: "npm: command not found"
**Solution**: Node.js not installed properly
- Download from https://nodejs.org/
- Restart VS Code after installing

### Problem: "MongoDB connection error"
**Solution**: MongoDB not running
- If using local: Open PowerShell and type `mongod` (starts MongoDB)
- If using cloud: Check connection string in `.env` is correct

### Problem: "Cannot find module..."
**Solution**: Dependencies not installed
- Run `npm install` again
- Delete `node_modules` folder and run `npm install`

---

## 📚 What's Next?

Once backend is running:
1. Set up Frontend
2. Create API endpoints for login, register, password save
3. Create database models (how passwords are stored)
4. Add encryption

---

## 💡 Quick Terminology

- **npm**: Package manager (downloads tools)
- **node_modules**: Folder with all downloaded packages
- **.env**: Secret configuration file
- **MongoDB**: Database (file storage system)
- **API**: Way frontend talks to backend
- **localhost:5000**: Your computer, port 5000

---

**Stuck? No problem!**
- Check errors in terminal
- Read the error message carefully
- Google the error message
- Ask for help

**Ready for Frontend? Go to FRONTEND_SETUP.md** 🚀
