import { configuration } from '../dist/vault.js';
import { runTicket } from '../dist/sorting.js';
import { consumer } from '../scripts/sort-queue.mjs';

// The queue/v2beta trigger makes this function private on Vercel.
export default { fetch: consumer(configuration(process.env), runTicket) };
