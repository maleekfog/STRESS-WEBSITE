import { PREORDERS_FILE, readJsonArray } from '../_store';
import type { ApiRequest, ApiResponse, StoredPreOrder } from '../_store';

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const query = req.query ?? {};
  const rawOrderId = Array.isArray(query.orderId) ? query.orderId[0] : query.orderId;
  const rawEmail = Array.isArray(query.email) ? query.email[0] : query.email;

  const orderIdQuery = String(rawOrderId ?? '').trim().toUpperCase();
  const emailQuery = String(rawEmail ?? '').trim().toLowerCase();

  if (!orderIdQuery && !emailQuery) {
    res.status(400).json({ error: 'Enter an Order ID or Email address to look up.' });
    return;
  }

  const orders = readJsonArray<StoredPreOrder>(PREORDERS_FILE);
  const matches = orders.filter((o) => {
    if (orderIdQuery && emailQuery) {
      return (
        o.orderId.toUpperCase() === orderIdQuery &&
        o.customer.email.toLowerCase() === emailQuery
      );
    }
    if (orderIdQuery) {
      return o.orderId.toUpperCase() === orderIdQuery;
    }
    return o.customer.email.toLowerCase() === emailQuery;
  });

  res.status(200).json({ orders: matches });
}
