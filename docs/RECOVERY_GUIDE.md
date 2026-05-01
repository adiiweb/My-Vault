# 🛡️ Disaster Recovery Guide - Nexious PassChain

This guide explains how to restore your passwords and vault if your system fails, or if you reinstall the application.

## 1. How Your Data is Stored
All your encrypted passwords, 2FA seeds, and account info are stored in a single file:
`backend/data/vault-db.json`

**Everything in this file is encrypted.** Even if someone finds this file, they cannot read your passwords without your **Master Password**.

## 2. Automated Backups
The system automatically creates a backup every time you save a change. 
- **Local Backups:** Stored in `backend/backups/`. The last 10 changes are kept.
- **External Backups (Recommended):** You can configure the system to sync these backups to a private folder or a git repository.

## 3. How to Restore After Reinstalling
If you move to a new laptop or reinstall the app:

1. **Install the App:** Clone the repository and run `npm install`.
2. **Restore the File:**
   - Take your latest `vault-backup-XXXX.json` file.
   - Rename it to `vault-db.json`.
   - Place it in the `backend/data/` folder.
3. **Start the Backend:** Run `npm run start:backend`.
4. **Login:** Use your **same email and Master Password**. 
   - Since the `vault-db.json` contains your encrypted keys, your Master Password will unlock it exactly as before.

## 4. Setting up Off-site Backup (Pro Tip)
To ensure you NEVER lose data, add these to your `backend/.env` file:

```bash
# Example: Sync to a folder that is synced with Google Drive/Dropbox
EXTERNAL_BACKUP_PATH=/home/user/Dropbox/Nexious_Backups

# OR Example: Sync to a private Git repository
BACKUP_GIT_REMOTE=git@github.com:yourusername/private-vault-backup.git
```

## 5. Emergency Recovery with Recovery Key
If you remember your email but forget your Master Password:
1. Go to the "Recover with Key" screen in the app.
2. Enter your **Recovery Key** (the one you saved during account creation).
3. Set a new Master Password.
4. The app will use the Recovery Key to re-encrypt your vault with the new password.

---
**Sir, hamesha apna Master Password aur Recovery Key yaad rakhein. Inke bina data recover karna impossible hai.**
