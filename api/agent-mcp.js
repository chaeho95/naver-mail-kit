import { cloudHandler } from '../dist/app/http/agent.js';
import { sendMail } from '../dist/entities/mailbox/index.js';
export default { fetch: cloudHandler(process.env, undefined, sendMail) };
