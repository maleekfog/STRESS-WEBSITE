import type { ApiRequest, ApiResponse } from './_store';

export default function handler(_req: ApiRequest, res: ApiResponse): void {
  res.status(200).json({ ok: true, brand: 'stress', batch: 'AW26 Batch 01' });
}
