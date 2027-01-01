import { webHandler } from '../dist/web.js';
import { sendMail } from '../dist/smtp.js';
import { enqueue } from '../scripts/sort-queue.mjs';
export default { fetch: webHandler(process.env, undefined, undefined, sendMail, enqueue) };
