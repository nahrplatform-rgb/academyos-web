import 'server-only';
import sharp from 'sharp';
import { PrepaidInputError } from './platform-prepaid';
import { paymentProofBytes } from './platform-prepaid-contract';

export async function normalizePaymentProof({ type, data }: { type: string; data: string }) {
  const image = Buffer.from(data, 'base64');
  if (!image.length || image.length > paymentProofBytes || image.toString('base64') !== data)
    throw new PrepaidInputError('invalid_proof');
  try {
    const decoder = sharp(image, { failOn: 'warning', limitInputPixels: 12_000_000 });
    const metadata = await decoder.metadata();
    const expectedFormat = type === 'image/png' ? 'png' : 'jpeg';
    if (metadata.format !== expectedFormat || !metadata.width || !metadata.height ||
        metadata.width > 4096 || metadata.height > 4096 || (metadata.pages ?? 1) !== 1)
      throw new PrepaidInputError('invalid_proof');
    const normalized = await decoder.rotate().flatten({ background: 'white' }).jpeg({ quality: 88 }).toBuffer();
    if (normalized.length > paymentProofBytes) throw new PrepaidInputError('invalid_proof');
    return normalized.toString('base64');
  } catch {
    throw new PrepaidInputError('invalid_proof');
  }
}
