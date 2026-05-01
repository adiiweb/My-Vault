'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const env = require('../config/env');

/**
 * BackupService handles off-site and redundant backups of the vault database.
 */
class BackupService {
  constructor() {
    this.backupDir = path.join(path.dirname(env.dataFile), '..', 'backups');
    this.externalPath = process.env.EXTERNAL_BACKUP_PATH || null;
    this.gitRemote = process.env.BACKUP_GIT_REMOTE || null;
  }

  /**
   * Performs a local backup and attempts an external sync if configured.
   */
  async performBackup() {
    if (!fs.existsSync(env.dataFile)) return;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `vault-backup-${timestamp}.json`;
    const localBackupPath = path.join(this.backupDir, backupFileName);

    // 1. Ensure local backup directory
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }

    // 2. Copy current DB to local backup
    fs.copyFileSync(env.dataFile, localBackupPath);
    console.log(`[BackupService] Local backup created: ${backupFileName}`);

    // 3. Perform External Sync (if configured)
    if (this.externalPath) {
      this.syncToExternalPath(localBackupPath, backupFileName);
    }

    if (this.gitRemote) {
      this.syncToGit();
    }

    // 4. Cleanup old local backups (keep last 10)
    this.cleanupOldBackups(10);
  }

  syncToExternalPath(source, fileName) {
    try {
      if (!fs.existsSync(this.externalPath)) {
        fs.mkdirSync(this.externalPath, { recursive: true });
      }
      const target = path.join(this.externalPath, fileName);
      fs.copyFileSync(source, target);
      console.log(`[BackupService] External backup synced to: ${this.externalPath}`);
    } catch (error) {
      console.error(`[BackupService] External sync failed: ${error.message}`);
    }
  }

  syncToGit() {
    try {
      // Initialize git in backup dir if not already
      if (!fs.existsSync(path.join(this.backupDir, '.git'))) {
        execSync('git init', { cwd: this.backupDir });
        execSync(`git remote add origin ${this.gitRemote}`, { cwd: this.backupDir });
      }
      
      // Commit and push
      execSync('git add .', { cwd: this.backupDir });
      execSync('git commit -m "Automated vault backup ' + new Date().toISOString() + '"', { cwd: this.backupDir });
      execSync('git push origin master', { cwd: this.backupDir });
      console.log(`[BackupService] Git backup pushed to remote.`);
    } catch (error) {
      console.error(`[BackupService] Git sync failed: ${error.message}`);
    }
  }

  cleanupOldBackups(keep) {
    try {
      const files = fs.readdirSync(this.backupDir)
        .filter(f => f.startsWith('vault-backup-'))
        .map(f => ({ name: f, time: fs.statSync(path.join(this.backupDir, f)).mtime.getTime() }))
        .sort((a, b) => b.time - a.time);

      if (files.length > keep) {
        files.slice(keep).forEach(f => fs.unlinkSync(path.join(this.backupDir, f.name)));
        console.log(`[BackupService] Cleaned up ${files.length - keep} old backups.`);
      }
    } catch (error) {
      console.error(`[BackupService] Cleanup failed: ${error.message}`);
    }
  }
}

module.exports = new BackupService();
