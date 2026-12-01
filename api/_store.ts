import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const FREE_SHIPPING_THRESHOLD = 1000;
export const FLAT_COURIER_FEE = 45;

export type PaymentMethod = 'invoice' | 'wire' | 'cod';

export interface LineItemPayload {
  garmentId: string;
  styleCode: string;
  name: string;
  size: string;
  quantity: number;
  unitPrice: number;
  image: string;
  customOverrides?: Record<string, unknown>;
}

export interface StoredPreOrder {
  orderId: string;
  createdAt: string;
  batch: string;
  estimatedDispatch: string;
  status: string;
  statusStep: number;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    country: string;
    postalCode: string;
    note?: string;
  };
  paymentMethod: PaymentMethod;
  items: LineItemPayload[];
  subtotal: number;
  shippingCost: number;
  total: number;
}

export interface SubscriberRecord {
  email: string;
  subscribedAt: string;
}

export interface ApiRequest {
  method?: string;
  body?: Record<string, unknown>;
  query?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

const DATA_DIR = process.env.VERCEL
  ? '/tmp/stress-data'
  : path.resolve(process.cwd(), '.data');

export const PREORDERS_FILE = path.join(DATA_DIR, 'preorders.json');
export const SUBSCRIBERS_FILE = path.join(DATA_DIR, 'subscribers.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readJsonArray<T>(filePath: string): T[] {
  ensureDataDir();
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeJsonArray<T>(filePath: string, data: T[]): void {
  ensureDataDir();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function generateOrderId(existing: StoredPreOrder[]): string {
  const existingIds = new Set(existing.map((o) => o.orderId));
  for (let i = 0; i < 20; i += 1) {
    const suffix = crypto.randomInt(1000, 9999);
    const candidate = `STR-26-${suffix}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `STR-26-${Date.now().toString().slice(-5)}`;
}
