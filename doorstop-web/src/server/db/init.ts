#!/usr/bin/env tsx
import { initDb } from './database.js';

console.log('Initializing database...');
initDb();
console.log('Database initialized successfully.');
