import {
  FLAT_COURIER_FEE,
  FREE_SHIPPING_THRESHOLD,
  PREORDERS_FILE,
  generateOrderId,
  readJsonArray,
  writeJsonArray,
} from './_store';
import type {
  ApiRequest,
  ApiResponse,
  LineItemPayload,
  PaymentMethod,
  StoredPreOrder,
} from './_store';

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const customer = (body.customer ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const paymentMethod: PaymentMethod =
    body.paymentMethod === 'wire' || body.paymentMethod === 'cod'
      ? body.paymentMethod
      : 'invoice';

  const fullName = String(customer.fullName ?? '').trim();
  const email = String(customer.email ?? '').trim().toLowerCase();
  const phone = String(customer.phone ?? '').trim();
  const address = String(customer.address ?? '').trim();
  const city = String(customer.city ?? '').trim();
  const country = String(customer.country ?? '').trim();
  const postalCode = String(customer.postalCode ?? '').trim();
  const note = String(customer.note ?? '').trim();

  if (!fullName || !email || !phone || !address || !city || !country || !postalCode) {
    res.status(400).json({ error: 'All shipping and contact fields are required.' });
    return;
  }

  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Cannot place an empty pre-order.' });
    return;
  }

  const items: LineItemPayload[] = [];
  for (const raw of rawItems) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
    const unitPrice = Math.max(1, Math.round(Number(item.unitPrice) || 0));
    const garmentId = String(item.garmentId ?? '').trim();
    const name = String(item.name ?? '').trim();
    const size = String(item.size ?? 'OS').trim();
    if (!garmentId || !name || unitPrice <= 0) {
      res.status(400).json({ error: 'Invalid pre-order line item.' });
      return;
    }
    items.push({
      garmentId,
      styleCode: String(item.styleCode ?? 'STR-AW26').trim(),
      name,
      size,
      quantity: qty,
      unitPrice,
      image: String(item.image ?? '').trim(),
      customOverrides:
        item.customOverrides && typeof item.customOverrides === 'object'
          ? (item.customOverrides as Record<string, unknown>)
          : undefined,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shippingCost = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_COURIER_FEE;
  const total = subtotal + shippingCost;

  const existing = readJsonArray<StoredPreOrder>(PREORDERS_FILE);
  const order: StoredPreOrder = {
    orderId: generateOrderId(existing),
    createdAt: new Date().toISOString(),
    batch: 'AW26 · Batch 01',
    estimatedDispatch: 'December 15 – December 30, 2026',
    status: 'Allocation Confirmed — Queued for AW26 Batch 01',
    statusStep: 1,
    customer: {
      fullName,
      email,
      phone,
      address,
      city,
      country,
      postalCode,
      note: note || undefined,
    },
    paymentMethod,
    items,
    subtotal,
    shippingCost,
    total,
  };

  existing.unshift(order);
  writeJsonArray(PREORDERS_FILE, existing);

  res.status(201).json({ order });
}
