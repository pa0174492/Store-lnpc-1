import { NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const folder = typeof body?.folder === 'string' ? body.folder : undefined;

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY || process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Cloudinary configuration missing.' }, { status: 500 });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const params = [];

  if (folder) {
    params.push(`folder=${folder}`);
  }

  params.push(`timestamp=${timestamp}`);

  const signature = crypto
    .createHash('sha1')
    .update(`${params.join('&')}${apiSecret}`)
    .digest('hex');

  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    signature,
  });
}
