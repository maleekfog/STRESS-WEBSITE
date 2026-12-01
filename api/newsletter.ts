import {
  SUBSCRIBERS_FILE,
  readJsonArray,
  writeJsonArray,
} from './_store';
import type { ApiRequest, ApiResponse, SubscriberRecord } from './_store';

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const subscribers = readJsonArray<SubscriberRecord>(SUBSCRIBERS_FILE);
  const alreadyExists = subscribers.some((s) => s.email === email);
  if (!alreadyExists) {
    subscribers.unshift({ email, subscribedAt: new Date().toISOString() });
    writeJsonArray(SUBSCRIBERS_FILE, subscribers);
  }

  res.status(201).json({ ok: true, alreadyExists });
}
