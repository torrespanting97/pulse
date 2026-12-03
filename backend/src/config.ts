import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DevicesConfig } from './types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// src/ -> ../../config/devices.json ; dist/ -> ../../config/devices.json (mismo layout)
const candidates = [
  process.env.DEVICES_PATH,
  path.resolve(here, '../../config/devices.json'),
  path.resolve(here, '../config/devices.json'),
  path.resolve(process.cwd(), 'config/devices.json'),
  path.resolve(process.cwd(), '../config/devices.json'),
].filter(Boolean) as string[];

function loadDevices(): DevicesConfig {
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf-8')) as DevicesConfig;
      for (const [id, d] of Object.entries(raw)) {
        if (!d.pricing?.length) throw new Error(`Device ${id} sin pricing`);
        if (!d.actionType) throw new Error(`Device ${id} sin actionType`);
      }
      return raw;
    }
  }
  throw new Error('config/devices.json no encontrado. Define DEVICES_PATH.');
}

export const DEVICES = loadDevices();
export const PORT = Number(process.env.PORT || 3000);
export const PEY_BASE_URL = (process.env.PEY_API_URL || 'https://api.pey.mx').replace(/\/codi\/pn$/, '').replace(/\/$/, '');
export const PEY_API_URL = `${PEY_BASE_URL}/codi/pn`;
export const PEY_API_KEY = process.env.PEY_API_KEY || '';
export const PEY_BANK_ACCOUNT_ID = process.env.PEY_BANK_ACCOUNT_ID || '';
export const PEY_WEBHOOK_SECRET = process.env.PEY_WEBHOOK_SECRET || '';
export const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
export const MQTT_BROKER = process.env.MQTT_BROKER || '';
export const MQTT_ENABLED = process.env.MQTT_ENABLED !== 'false' && Boolean(MQTT_BROKER);
