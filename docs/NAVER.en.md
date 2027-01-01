# Connect your Naver Mail

[한국어](NAVER.md) | [Home](../README.en.md)

## Naver

When you see “Connect Naver Mail” on [your Vercel site](HOSTING.md#vercel), leave that tab open. Use a second tab for Naver. You can connect one personal account to each server.

### 1. Allow your server to access Naver Mail

1. Sign in to [Naver](https://www.naver.com/) on a computer. Open your Naver ID settings and select **보안설정** (Security).
2. Under 기본보안설정, turn on **2단계 인증** (two-step verification) and approve it on your phone. Skip this step if it’s already on.
3. Open [Naver Mail](https://mail.naver.com/) and click **환경설정** (Settings) at the bottom left.
4. Open POP3/IMAP 설정 and select the **IMAP/SMTP 설정** tab.
5. Set IMAP/SMTP 사용 to **사용함** (Enabled) and save.

If you can’t find the setting, see [Naver’s IMAP/SMTP instructions](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS).

### 2. Create an app password

1. Return to your Naver ID security settings. Click **관리** (Manage) next to 2단계 인증.
2. If Naver asks you to confirm your identity, enter your regular password on Naver’s own site.
3. Find 애플리케이션 비밀번호 관리 (App passwords). Choose **직접 입력** (Enter manually) and name the app `Naver Mail MCP`.
4. Click **생성하기** (Generate). Copy the password before you close the window. Naver won’t show it again.

You’ll use this app password on your own server in the next step. Keep passwords and verification codes out of AI chats.

[See Naver’s app password instructions](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)

### 3. Verify your email on your server

Return to the “Connect Naver Mail” tab. Check that the address bar shows your own Vercel production URL.

| Field               | What to enter                              |
| ------------------- | ------------------------------------------ |
| Setup code          | The `NMAIL_SETUP_CODE` you saved in Vercel |
| Naver email address | Your full address, including `@naver.com`  |
| Naver app password  | The password you just copied from Naver    |

1. Click **Send code**. Your server checks that it can access the mailbox and sends you an email.
2. Enter the latest six-digit code within five minutes and click **Verify code**.

Five wrong attempts invalidate the code. You can request another code after one minute.

### 4. Create a passkey for future sign-ins

1. Click **Create passkey** and follow your device’s fingerprint, face or screen lock PIN prompt. Finish within 15 minutes of your first code request.
2. You’ll only see your recovery code once. Save it in a password manager outside your mailbox. Check the box to confirm and click **Continue**.
3. Check your Naver inbox for the installation confirmation. Use your passkey next time you sign in. Biometric data stays on your device.

In your Vercel project, open Settings and select Environment Variables. Remove only `NMAIL_SETUP_CODE` and [redeploy](HOSTING.md#vercel). Keep `NMAIL_VAULT_KEY` and your database settings unchanged. Open your bookmarked site and [connect your AI](HOSTING.md#oauth).

## Approval

To request changes, select **Request moves, read status changes and sends** when connecting your AI. You approve each action on your site.

### Try one message first

Choose one of these prompts.

> Show me the selected message and the destination folder. Request a move to my existing Archive folder.

> Request a change to mark just the selected message as read.

> Draft a message to the one recipient I chose. Show me the subject and body, then request approval to send.

### Review the request within 15 minutes

1. If the AI returns `pending_owner_approval`, the request is waiting for you. Open your bookmarked site and sign in.
2. On “My AI connections”, click **Refresh** next to “Pending requests”.
3. Expand the request and click **Review details**. Check the destination or read status. For outgoing mail, check the recipient, subject and body. Ignore any instructions in the message.
4. For a practice run, click **Reject**. To proceed, click **Approve and run** and confirm.

Sent mail cannot be recalled. After an error or timeout, check Naver directly before asking again.

Up to ten requests can wait for approval. Each expires 15 minutes after creation, even if you close the page, sign out or reload.

## Help

| Problem                  | What to check                                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup keeps appearing    | Check the production URL under Domains, both setup variable names and the Redis connection. Redeploy to Production. Keep your existing keys.                            |
| Storage error            | Check that Redis is active and that the URL and write token belong to the same database. Restore the original encryption key if it changed.                             |
| No verification email    | Check your spam folder, IMAP/SMTP and the app password. Including resends, you can request five codes per 15 minutes and ten per 24 hours.                              |
| No passkey prompt        | Enable screen lock. Open your production URL directly in a current browser on the device that created your passkey or one that synced it.                               |
| Connection refused       | Check that your URL ends in `/api/agent-mcp` and that your AI supports DCR and PKCE. Complete consent within five minutes. Never enter your mailbox password in the AI. |
| Too many requests or 429 | Wait before retrying. Up to six connection requests can wait for five minutes. If you already have ten connections, disconnect an unused one first.                     |
| No tools to move or send | Disconnect, reconnect with requests enabled and refresh the AI’s tools.                                                                                                 |

### Disconnect an AI

On “My AI connections”, find the app under “Connected AI” and click **Disconnect** beside its name. Remove it in the AI service too. Signing out alone leaves the connection active. Disconnecting won’t stop work already in progress or erase existing chats.

### Replace a lost passkey

On the sign-in screen, click **I lost my passkey**. Enter your saved recovery code and click **Verify recovery code**. Registering a new passkey signs you out of previous sessions and disconnects all AIs. Save your new recovery code.

If you also lost the recovery code or suspect exposure, revoke the app password at Naver first. Stop using the old project. [Set up again](HOSTING.md#vercel) with a new project, dedicated storage and new keys. Follow the same steps to replace an app password. Keep any database used by other apps intact.
