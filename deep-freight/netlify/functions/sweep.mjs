import { getStore } from '@netlify/blobs';
import { sweep, blobStore } from '../lib/room.mjs';
export default async () => { await sweep(blobStore(getStore({ name: 'deep-freight', consistency: 'strong' }))); };
export const config = { schedule: '@daily' };
