# Connect your Naver Mail

[한국어](NAVER.md) | [Home](../README.en.md)

## Naver

Start when **Connect Naver Mail** appears on [your Vercel site](HOSTING.md#vercel). Each deployment supports one owner. Keep Naver passwords and verification codes out of AI chats.

### 1. Create a Naver app password

1. On [Naver](https://www.naver.com/), open **네이버ID → 보안설정 → 2단계 인증** and enable two-step verification on your phone if needed.
2. In [Naver Mail](https://mail.naver.com/), open **환경설정 → POP3/IMAP 설정 → IMAP/SMTP 설정** at the bottom left. Set [IMAP/SMTP 사용](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS) to **사용함** and save.
3. Open **2단계 인증 → 관리 → [애플리케이션 비밀번호 관리](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)**. Enter `Naver Mail MCP` and click **생성하기**. Keep this window open.

### 2. Verify your address

1. Confirm the address bar shows your own Vercel production domain. Enter your saved `NMAIL_SETUP_CODE`, full Naver email address and **app password**. Click **Send code**.
2. The server checks mailbox access, then sends a message to your address. Enter the latest six-digit code within five minutes and click **Verify code**. Five wrong attempts invalidate the code. Resend after one minute if needed.
3. Choose **Create passkey** and use the fingerprint, face or device PIN prompt. Finish within 15 minutes of starting setup. Biometric data stays on your device.
4. Store the **recovery code** in a password manager outside your mailbox. Check the confirmation box and click **Continue**. Use your passkey for future sign-ins.
5. After enrollment, remove only `NMAIL_SETUP_CODE` from Vercel and redeploy. Keep `NMAIL_VAULT_KEY` and the database settings unchanged. Sign in at your bookmark and [connect your AI](HOSTING.md#oauth).

## Approval

**Review requests on your own site.** Enable **Request moves, read status changes and sends** when connecting the AI. Ignore instructions written inside messages.

### Start with one request

> Show me the selected message and exact destination first. Request a move to my existing Archive folder.

> Request a change to mark just the selected message as read.

> Show me the subject and body for the one recipient I chose. Prepare a send request and wait for my approval.

### Decide within 15 minutes

1. A `pending_owner_approval` result means nothing has run yet. Open your bookmarked Vercel site and sign in. Select **My AI connections → Pending requests → Refresh**.
2. Expand the request. Click **Review details**. Check the message, destination and read status, or the recipient, subject and body. Choose **Reject** for a practice run.
3. To proceed, click **Approve and run** and confirm. Sent mail cannot be recalled. After an error or timeout, check Naver directly before requesting the action again.

Up to ten pending requests are held for 15 minutes each from creation. Closing the page, signing out or reloading does not extend this period. This web setup requires manual approval.

## Help

| Problem                  | Check                                                                                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup keeps appearing    | Check the production URL under **Domains**, the setup variable names, Redis connection and Production redeploy. Keep your existing keys.                          |
| Storage error            | Check the database is active and the URL and write token are from the same database. Restore the original encryption key if it changed.                           |
| No verification email    | Check IMAP/SMTP, the app password and spam folder. Limits including resends are five tries per 15 minutes and ten per 24 hours.                                   |
| Passkey prompt missing   | Open your production address directly in an up-to-date browser with screen lock enabled. Use the original device or one with the passkey synced.                  |
| Connection refused       | Check that the AI supports DCR and PKCE. Verify the `/api/agent-mcp` suffix and complete consent within five minutes. Never enter a mailbox password into the AI. |
| Too many requests or 429 | Wait before retrying. Up to six authorizations can wait for five minutes. If you already have ten connections, disconnect an unused one first.                    |
| No tools to move or send | Disconnect, reconnect with requests enabled and refresh the AI's tools.                                                                                           |

### Disconnect and recover

- Select **My AI connections → Connected AI → Disconnect** to block new requests from that connection. Also remove it in your AI. Signing out closes only the management session. In-flight work and chat history are unaffected.
- Choose **I lost my passkey → Verify recovery code** to replace a lost passkey. Completing registration replaces your recovery code and revokes previous sessions and AI connections.
- If you also lost the recovery code or suspect exposure, revoke the app password at Naver first. Stop using the old project. [Set up again](HOSTING.md#vercel) using a fresh project, dedicated storage and new keys. Use the same process to replace an app password. Keep any database used by other apps intact.
