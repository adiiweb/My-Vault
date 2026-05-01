# 🐙 GitHub Sync Setup Guide - Nexious PassChain

By using a private GitHub repository, you can sync your passwords across all your devices (Laptop, Mobile, etc.) without needing a local server or a fixed IP address.

## Step 1: Create a Private Repository
1. Log in to your [GitHub account](https://github.com/).
2. Click the **+** icon in the top right and select **New repository**.
3. Repository name: `my-vault` (or anything you like).
4. **Important:** Select **Private**.
5. Click **Create repository**.
6. **Note down the name:** It will look like `your-username/my-vault`.

## Step 2: Generate a Personal Access Token (PAT)
1. Go to your GitHub **Settings** (Click your profile picture -> Settings).
2. Scroll down to **Developer settings** (left sidebar).
3. Select **Personal access tokens** -> **Tokens (classic)**.
4. Click **Generate new token** -> **Generate new token (classic)**.
5. Note: `Nexious PassChain Sync`.
6. Expiration: Select `No expiration` (if you don't want to redo this every few months).
7. **Select Scopes:** Check the box for **repo** (Full control of private repositories).
8. Scroll to the bottom and click **Generate token**.
9. **⚠️ Copy the Token:** GitHub will show this only once. Copy it immediately!

## Step 3: Connect the App
1. Open your Nexious PassChain App.
2. Go to **Account Settings**.
3. Under **GitHub Synchronization**:
   - Paste your **Token**.
   - Type your **Repository** (e.g., `adii/my-vault`).
4. Click **Verify & Save GitHub Sync**.

## How it Works
- **Automatic Sync:** Every time you unlock your vault, the app pulls the latest data from GitHub.
- **Auto-Save:** Every time you add, edit, or delete a password, the app encrypts the changes and pushes them to your private repo.
- **No Server Needed:** You can now stop the `npm run start:backend` command on your laptop. The app is now independent!

---
**Sir, aapka data GitHub par 100% encrypted rahega. Agar koi aapka GitHub account access bhi kar le, toh wo aapke passwords nahi dekh payega bina aapke Master Password ke.**
