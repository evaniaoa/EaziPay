// USER MANAGEMENT - Create/Update Users in EaziPay
// Run this script with: node create-users.js

import sqlite3 from 'sqlite3';
import bcryptjs from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'pos_system.db');
const db = new sqlite3.Database(dbPath);

// Create readline interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Helper function to ask questions
function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

// Add new user
async function addUser(username, password, email, fullName, role) {
  return new Promise((resolve, reject) => {
    bcryptjs.hash(password, 10, (err, hashedPassword) => {
      if (err) {
        reject(err);
        return;
      }

      const sql = `
        INSERT INTO users (username, password, email, full_name, role, is_active)
        VALUES (?, ?, ?, ?, ?, 1)
      `;

      db.run(sql, [username, hashedPassword, email, fullName, role], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });
    });
  });
}

// Update user password
async function updatePassword(username, newPassword) {
  return new Promise((resolve, reject) => {
    bcryptjs.hash(newPassword, 10, (err, hashedPassword) => {
      if (err) {
        reject(err);
        return;
      }

      const sql = `UPDATE users SET password = ? WHERE username = ?`;

      db.run(sql, [hashedPassword, username], function(err) {
        if (err) {
          reject(err);
        } else {
          if (this.changes > 0) {
            resolve(true);
          } else {
            reject(new Error('User not found'));
          }
        }
      });
    });
  });
}

// List all users
async function listUsers() {
  return new Promise((resolve, reject) => {
    const sql = `SELECT id, username, email, full_name, role, is_active FROM users`;

    db.all(sql, [], (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
    
  });
}

// Delete user
async function deleteUser(username) {
  return new Promise((resolve, reject) => {
    const sql = `DELETE FROM users WHERE username = ?`;

    db.run(sql, [username], function(err) {
      if (err) {
        reject(err);
      } else {
        if (this.changes > 0) {
          resolve(true);
        } else {
          reject(new Error('User not found'));
        }
      }
    });
  });
}

// Main menu
async function mainMenu() {
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║    EaziPay - User Management System    ║');
  console.log('╚════════════════════════════════════════╝\n');

  let running = true;

  while (running) {
    console.log('\nOptions:');
    console.log('1. Add new user');
    console.log('2. Update password');
    console.log('3. List all users');
    console.log('4. Delete user');
    console.log('5. Exit');

    const choice = await question('\nSelect option (1-5): ');

    switch (choice) {
      case '1':
        await addNewUserInteractive();
        break;
      case '2':
        await updatePasswordInteractive();
        break;
      case '3':
        await listAllUsers();
        break;
      case '4':
        await deleteUserInteractive();
        break;
      case '5':
        running = false;
        console.log('\n✅ Goodbye!');
        break;
      default:
        console.log('❌ Invalid option');
    }
  }

  db.close();
  rl.close();
}

// Add new user interactive
async function addNewUserInteractive() {
  console.log('\n─── Add New User ───');

  const username = await question('Username: ');
  const password = await question('Password: ');
  const email = await question('Email: ');
  const fullName = await question('Full Name: ');

  console.log('\nRole options:');
  console.log('1. Admin (full access)');
  console.log('2. Manager (inventory & sales)');
  console.log('3. Cashier (POS only)');

  const roleChoice = await question('Select role (1-3): ');
  
  let role = 'cashier';
  if (roleChoice === '1') role = 'admin';
  if (roleChoice === '2') role = 'manager';

  try {
    await addUser(username, password, email, fullName, role);
    console.log(`\n✅ User "${username}" created successfully!`);
    console.log(`   Role: ${role}`);
  } catch (err) {
    console.log(`\n❌ Error: ${err.message}`);
  }
}

// Update password interactive
async function updatePasswordInteractive() {
  console.log('\n─── Update Password ───');

  const username = await question('Username: ');
  const newPassword = await question('New Password: ');

  try {
    await updatePassword(username, newPassword);
    console.log(`\n✅ Password updated for "${username}"`);
  } catch (err) {
    console.log(`\n❌ Error: ${err.message}`);
  }
}

// List all users
async function listAllUsers() {
  console.log('\n─── All Users ───\n');

  try {
    const users = await listUsers();

    if (users.length === 0) {
      console.log('No users found');
      return;
    }

    console.log('ID | Username        | Email                    | Full Name           | Role     | Active');
    console.log('─'.repeat(95));

    users.forEach(user => {
      const active = user.is_active ? '✅' : '❌';
      console.log(
        `${String(user.id).padEnd(2)} | ${String(user.username).padEnd(15)} | ${String(user.email || '-').padEnd(24)} | ${String(user.full_name || '-').padEnd(19)} | ${String(user.role).padEnd(8)} | ${active}`
      );
    });

    console.log('\n' + '─'.repeat(95));
    console.log(`Total: ${users.length} user(s)`);
  } catch (err) {
    console.log(`❌ Error: ${err.message}`);
  }
}

// Delete user interactive
async function deleteUserInteractive() {
  console.log('\n─── Delete User ───');

  const username = await question('Username to delete: ');
  const confirm = await question(`Are you sure you want to delete "${username}"? (yes/no): `);

  if (confirm.toLowerCase() === 'yes') {
    try {
      await deleteUser(username);
      console.log(`\n✅ User "${username}" deleted successfully!`);
    } catch (err) {
      console.log(`\n❌ Error: ${err.message}`);
    }
  } else {
    console.log('\n❌ Deletion cancelled');
  }
}

// Run the app
mainMenu().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
