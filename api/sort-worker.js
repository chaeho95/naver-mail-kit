import { configuration } from '../dist/entities/mailbox/index.js';
import { runTicket } from '../dist/features/organize-mail/index.js';
import { consumer } from '../scripts/sort-queue.mjs';

// The queue/v2beta trigger makes this function private on Vercel.
export default { fetch: consumer(configuration(process.env), runTicket) };
