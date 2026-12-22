import { getStore } from '@netlify/blobs';
import { handle, blobStore } from '../lib/room.mjs';
export default (req) => handle(req, blobStore(getStore({ name: 'deep-freight', consistency: 'strong' })), process.env);
export const config = { path: '/api/room' };
