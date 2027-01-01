import { webHandler } from '../dist/app/http/owner.js';
import { sendMail } from '../dist/entities/mailbox/index.js';
import { enqueue } from '../scripts/sort-queue.mjs';
export default { fetch: webHandler(process.env, undefined, undefined, sendMail, enqueue) };
