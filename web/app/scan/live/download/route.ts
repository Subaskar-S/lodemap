import { apiBaseUrl, apiToken } from '@/lib/api';
import { handleDownload } from '@/lib/download';
import type { NextRequest } from 'next/server';

/** `GET /scan/live/download?address=...&cluster=...&format=...` sends one report as a file. */
export async function GET(request: NextRequest): Promise<Response> {
  return handleDownload(request.nextUrl.searchParams, {
    baseUrl: apiBaseUrl(),
    token: apiToken(),
  });
}
