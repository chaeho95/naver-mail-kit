import { webHandler } from '../dist/app/http/owner.js';
import { sendMail } from '../dist/entities/mailbox/index.js';
export default { fetch: webHandler(process.env, undefined, undefined, sendMail) };
