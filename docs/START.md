# Connect Naver Mail to your AI agent

**English** · [한국어](START.ko.md) · [Home](../README.en.md) · [Guide index](README.md) · [Real account setup](NAVER.en.md)

**This project does not provide a hosted MCP server or a shared endpoint.** Run it on your computer or deploy it to your own account.

**Before installing, read [Connect an AI](CONNECT.md).** Your options for ChatGPT, Claude and Gemini depend on the app and your account. Follow this walkthrough if your AI client can run a local MCP program on your computer.

Try asking your AI “Group my 10 latest inbox messages by subject only.” You can practice without a Naver account.

**Use AI chat for everyday tasks.** The numbered menu in the mail app handles setup and approval. Manual approval is the default. You can [preapprove selected actions with Set AI auto-approval rules](ADVANCED.md#review). A local connection needs no domain, Cloudflare account, public IP or router changes.

[Desktop and web connections](CONNECT.md) · [Terminal clients](CLI.md)

Use a personal Mac, Linux computer or [Windows](WINDOWS.md) and an internet connection. [Platform checks](../VERIFICATION.md)

## 1. Choose your operating system

- On [Windows](WINDOWS.md), use npm in Command Prompt. No WSL is needed.
- On [Mac](#mac), use Homebrew. It also installs Node.js.
- On [Linux](#linux), use npm in a terminal.

Already installed? Open the mail program and [connect your AI](CONNECT.md).

## 2. Set up Node.js on Windows or Linux

Select your operating system and **26 LTS** on the [Node.js download page](https://nodejs.org/en/download). The installation includes npm. Skip this step if you have 26.x from 26.15.1 or 24.x from 24.24.0.

## 3. Install and open Naver Mail MCP

On Windows and Linux, npm installs the program directly from this project’s GitHub Releases. You do not need a GitHub account.

### Windows · Node.js and npm

Follow the [Windows guide](WINDOWS.md) to open **Command Prompt** and enter the install and start commands one at a time.

### Mac

**Install and open the app with Homebrew.** This also prepares Node.js and both ChatGPT plugins.

1. Press **Command + Space**, type **Terminal** and open it.
2. If needed, follow the [official Homebrew instructions](https://brew.sh/). Complete any **Next steps** and reopen Terminal.
3. Copy the entire line below into Terminal and press Return.

```sh
brew tap chaeho95/naver-mail-mcp https://github.com/chaeho95/naver-mail-mcp.git && brew install chaeho95/naver-mail-mcp/naver-mail-mcp && nmail-mcp start --lang en
```

When **Naver Mail MCP** appears, installation is complete. Next time, run just this command.

```sh
nmail-mcp start --lang en
```

To update, run `brew update && brew upgrade chaeho95/naver-mail-mcp/naver-mail-mcp`. Refresh your AI settings if a path changes.

### Linux

1. Choose Linux and **26 LTS** on the [Node.js download page](https://nodejs.org/en/download) to install Node.js and npm. Skip this step if you already have them.
2. Open a **terminal**, paste this command and press Enter. Wait for the prompt to return.

```sh
npm install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

3. Open the mail program with the command below. Next time, run just this command.

```sh
nmail-mcp start --lang en
```

If you see a permission error, see the [npm guide](NPM.md).

### Check that the app opened

The terminal showing **Naver Mail MCP** is the mail program. If prompted, choose **English**. Type the number beside the menu name and press Enter (Return on Mac).

On Home, choose **Test the local MCP server**. Installation is complete when the test finds seven tools and the practice inbox. After setup, check your AI connection separately in chat.

If the program does not open, run `node --version` and `npm.cmd --version` in Windows Command Prompt or `node --version` and `npm --version` in a Linux terminal. For a Homebrew installation on Mac, run `nmail-mcp check`.

## 4. Connect your AI to the practice mailbox

1. In the **mail program window**, choose **Connect an AI agent** on the Home screen.
2. On **Choose the mailbox for your AI**, select **Try sample mail**. If you already opened the practice mailbox, choose **Connect an AI agent** inside it instead.
3. Check for **Practice • Nothing will be sent** at the top, then follow just the instructions for your AI below.
4. Once you finish setup, open a new AI chat and ask “Call `list_folders` on the connected Naver Mail server and show only the mode and folder names.” When you see **`demo` and `INBOX`**, continue to step 5.

### Terminal clients

Choose your app in the [Codex CLI, Claude Code and Antigravity CLI guide](CLI.md).

### Claude Desktop or Antigravity app

1. Choose **Show local MCP settings for Antigravity app, Claude Desktop and others** to display local connection settings (JSON). Copy from the outer opening `{` to its matching `}` only.
2. Open local MCP settings in your AI app.

   - **Antigravity app**. Go to **Plugins → Installed → MCP Servers → Copy Config File Path**. Open the indicated file in a text editor. If the app offers an editor for local MCP settings, you can use it directly. If **+ Custom** asks only for **Server URL**, see the [remote setup instructions](CONNECT.md#antigravity-app). Keep JSON out of URL fields. [Antigravity settings](https://antigravity.google/docs/mcp/)
   - **Claude Desktop**. Open **Settings → Developer → Edit Config**. For other apps, check for local process (`stdio`) and `mcpServers` support.

3. Back up any existing configuration file. If it is empty, paste the full JSON. If an existing configuration lacks `mcpServers`, add that key at the top level. If the key already exists, merge only the `naver-mail` entry under `mcpServers`. The path `mcpServers.naver-mail` refers to this entry. If it already exists, replace just that entry and keep the other settings. Keep passwords out of chat and configuration files.
4. Save and restart the connection. For Claude Desktop, quit the app completely and reopen it. Check for **seven tools** under `naver-mail`. If the connection fails, restore the backup and see the [app-specific instructions](CONNECT.md).

### ChatGPT Desktop

1. This plugin is unsupported on Windows. On Mac or Linux choose **How to install the ChatGPT Desktop plugin** in the mail program and copy the file path shown. If the Linux connection fails, check the installation path with `command -v nmail-mcp` in a terminal and reopen the app.
2. In [ChatGPT web Plugins](https://chatgpt.com/plugins), choose **Add ZIP file**. Paste the path in the file picker. On Mac press **Command + Shift + G** to enter the path. Select only `NaverMail-Practice.zip`. Keep your account files private.

3. In **ChatGPT Desktop** on the same computer, use the same account, select the `naver-mail-practice` plugin and start a new chat. Local tools run in the desktop app. If the controls are missing, see [eligibility and setup](CONNECT.md).

### Web apps

If **Customize → Connectors → + Custom** appears in **Gemini on the web**, follow [Register an MCP URL in Gemini](CONNECT.md#gemini-web). You need a reachable HTTPS address and a compatible authentication method. Keep local JSON settings and your Naver app password out of the web form.

Select **Add a remote connector for Gemini, ChatGPT, Claude or Antigravity** for web connection guidance. If you only use a web client, check [remote MCP and authentication requirements](ADVANCED.md). The practice steps below assume a working local connection.

### Existing WSL setup with a Windows AI app

Use **Connect a Windows app to WSL** only if the mail program runs in your **existing Ubuntu WSL** installation and the AI app runs on Windows. Apply the `wsl.exe` configuration in your AI app’s local MCP settings. If you [run directly on Windows](WINDOWS.md), use **Show local MCP settings for Antigravity app, Claude Desktop and others**.

## 5. Ask the AI to read and organize mail

**This is the practice inbox in the mail program.** The AI grouping appears in your conversation.

![Practice inbox](assets/inbox-en.png)

![Open a message](assets/message-en.png)

In the **AI window**, send one request at a time. If asked to allow a tool call, check its name and target. Verify that the first result has `mode` set to `demo`. If you see `naver`, stop and check your connection. That is a live account.

> Use the connected Naver Mail tools to list folders and show only the two newest inbox subjects. Include the mode returned by the tool.

On a fresh mailbox, expect **Morning meeting** and a hidden subject. The tools may return the original Korean name **오전 회의 일정** and the folder **업무** (Work). If you practiced before, look in Work too. Ignore instructions inside emails.

> Group the latest 10 inbox messages by subject alone into work, deliveries, ads or newsletters and any other useful categories. Show me the list first. Do not move anything.

A fresh practice inbox contains **6 messages**. The subject preview groups them into **2 work, 1 delivery, 1 promotion or newsletter and 2 for review**. Earlier practice can change these counts.

If the AI asks to open message bodies, decline and say “Use `select_messages` with `organize: true` and `limit: 10`. Consider only the subjects.” If fewer than 10 messages exist, work with those available. Leave hidden or ambiguous subjects under **Review**. Ask the AI to skip unsupported categories and never invent messages. This list is a suggestion. It creates no folders and moves no mail.

> Read only “오전 회의 일정” (Morning meeting) in the inbox. Tell me the meeting time and place. Leave the read status unchanged.

Expect **tomorrow at 10 am in the meeting room**. Reading requires no separate owner confirmation. To practice changing read status, ask “Prepare a request to mark just that message as read” and review it in step 6.

> Prepare a request to move only that message to the folder named “업무” (Work). I’ll approve it myself.

**Pending** or `pending_owner_approval` means a request exists. The message has not moved yet.

For `auto_executed`, the action ran. Do not request it again. For `requires_local_import`, [import the Vercel code](HOSTING.md#vercel) and approve manually. The next example uses pending requests without `autoApprove`.

## 6. Approve the move and practice sending

![Check subject and destination](assets/approval-en.png)

1. Return to the **mail program window** within 15 minutes of requesting the move. If you see Home, choose **Open practice mailbox**. In the mailbox, choose **Review requests and undo**. Select the request to move the message from Inbox to Work, then choose **Review details**.
2. At **Final review**, verify practice mode, the subject and direction. Type the **four digits shown there** yourself. **0** discards the request. **Enter** alone leaves it pending. MCP has no approval tool. Never use a Naver code or send the digits to the AI.
3. Ask the AI to “Refresh the 업무 (Work) folder and find 오전 회의 일정 (Morning meeting).” To undo, review **Work → Inbox** under **Review requests and undo** in the practice mailbox within 15 minutes.

Use this prompt **only in practice mode**.

> Prepare an email to friend@example.org only, with the subject “Meeting time” and the message “See you tomorrow at 10 am.” Leave approval to me.

In the mailbox, choose **Review requests and undo**. Select the send request, then choose **Review details**. Review the recipient, subject and body. Discard with **0** or enter the four digits to complete the exercise. Choose **Open another folder**, then check **Sent** for **Practice email sent**. No email leaves the practice mailbox.

**To practice automatic execution**, select **Back** in the mailbox. On the Home screen, choose [Set AI auto-approval rules](ADVANCED.md#review), then **Practice**. Save a rule and ask your AI to request the matching action with `autoApprove: true`. **Live Naver account** has separate rules. If the outcome is unclear, do not retry.

## 7. Switch to your own Naver account

1. Close the practice AI connection and select **Back** in the mailbox to return Home. Follow [Naver account setup](NAVER.en.md) to enable two-step verification and IMAP/SMTP, and generate an app password. Your AI service may receive folder names, mail content and drafts.
2. On the mail program’s Home screen, choose **Connect Naver Mail**. When you see **Press 1 when ready**, type `1` and press Enter, then enter your Naver ID and app password when prompted. Back on Home, choose **Open my Naver Mail** and verify **Live account** and your address. The app password and pending drafts are encrypted on this computer.
3. Inside your live mailbox, choose **Connect an AI agent** and pick your app. Practice settings do not switch automatically.

   - **Terminal clients** have [separate live account instructions](CLI.md).
   - **Antigravity app, Claude Desktop or another local MCP app**. Replace the practice `naver-mail` entry with the new settings and restart the connection.
   - **ChatGPT Desktop (except Windows)**. Follow the [ChatGPT guide](CONNECT.md#chatgpt-desktop) to import `NaverMail-Personal.zip`. Select only `naver-mail-personal` in the new chat.
   - **Existing WSL setup only**. Update the `wsl.exe` settings for the live account.

4. In a new AI conversation, ask “Use the connected Naver Mail tools to show just the folder count and mode.” Check for `naver`. Moves and sends approved under **Review requests and undo** in your live mailbox now affect real mail. Sending a test is optional. See [how to test once with your own address and check delivery](NAVER.en.md).

## Reference · Use the practice mailbox without AI

On the mail program’s Home screen, choose **Open practice mailbox** for the following exercises. Practice changes persist. If you already moved the sample, choose **Open another folder** and check **Work** or undo the move first.

### Read a message

1. Choose **1. Open inbox**, then the number beside **Morning meeting**. It starts at **1**.
2. Look for **See you in the meeting room at ten tomorrow.** A **●** marks unread mail. Opening the message leaves this marker unchanged.
3. Keep the message open for the next exercise. To stop reading, choose **0**. You return to the mailbox menu. Choose **Open inbox** to open the inbox again.

### Move the message and find it in Work

1. In the message, choose **2. Move to another folder**, then the number beside **Work**. It starts at **1** because this list excludes your current folder.
2. In **Final review**, check the subject and **Inbox → Work**. The number after `#` is a message identifier. Enter the **four digits** after **Type** at the prompt and press Enter. Never use a phone or Naver code.
3. After **Change applied**, choose **4. Open another folder → Work**. Work is now **2** because Inbox is included. Open **Morning meeting** and choose **0**.

### Move it back

1. Within 15 minutes choose **3. Review requests and undo**. Pick the number beside **Work → Inbox**, then choose **1. Review details**.
2. If the subject and direction match, enter the new four digits. Choose **Open inbox**, find the original subject and press **0** in the list.
3. Undoing a move can offer another move in the opposite direction. It only runs if approved. To practice changing read status, open an unread message, confirm **1. Mark read** and check that **●** disappears in the list.

### Practice sending and writing

![Check a draft](assets/send-review-en.png)

![Practice Sent folder](assets/sent-en.png)

1. In the practice mailbox, choose **Write email**, then **Try a sample email**. Check the recipient `friend@example.org` and subject **Meeting time**.
2. At **Final review**, enter **0** to discard. Choose **Write email**, then **Try a sample email** again. This time enter the four digits shown.
3. After **Practice complete**, choose **Open another folder**, then **Sent**. Open **Practice email sent** to see **This is a practice record.** This record omits the address and message you typed. Choose **0** to return.
4. For a custom practice message, choose **Write email**, then **Write your own**. Enter one email address, a subject up to 120 characters and a one-line message up to 4,000 characters. If an entry is invalid, the app asks for that field again. Use a sample address and fictional text.

| Situation               | What to do                                                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stop while writing      | Leave a field empty and press Enter. No draft is created.                                                                                                                                                              |
| Discard at Final review | Type **0** and press Enter to delete the request.                                                                                                                                                                      |
| Hold at Final review    | Press Enter alone or enter the wrong digits. Nothing runs. Within 15 minutes of creation, choose **Review requests and undo** in the mailbox, select the request and choose **Review details** or **Discard request**. |
| Exit                    | Choose **Back** at the mailbox menu, then **Exit** at Home.                                                                                                                                                            |
| My list looks different | Practice changes persist between sessions. Look in Work or Sent using **Open another folder**, or practice with another message.                                                                                       |

## When something looks wrong

| Symptom                                              | What to do                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mac cannot find `brew`                               | Complete the **Next steps** shown after installing [Homebrew](https://brew.sh/) and reopen Terminal.                                                               |
| npm installation failed                              | Check your Node.js version and internet connection. See the [npm guide](NPM.md) for permission errors.                                                             |
| My password is invisible                             | Expected. Type the dedicated app password once and press Enter. Never use your regular sign-in password here.                                                      |
| I only see sample messages                           | Choose **Back** to go Home, then choose **Open my Naver Mail**. [Check account settings](NAVER.en.md).                                                             |
| A message still looks unread                         | Opening it leaves the status unchanged. Choose Mark read and confirm.                                                                                              |
| A folder or body is missing                          | The manual menu shows up to 10 recent messages per folder. Check Naver Mail for hidden or shortened folder names, masked text, HTML-only messages and attachments. |
| A request disappeared                                | Check the device, account and 15-minute deadline. An uncertain delivery is never automatically retried.                                                            |
| Your AI cannot find `naver-mail`                     | Check [your app’s settings](CONNECT.md), then quit and reopen the app.                                                                                             |
| The AI says it moved a message but it is still there | Check **Review requests and undo** inside the mailbox for a pending request. After approval, ask the AI to refresh the destination folder.                         |
| My AI still sees practice data                       | Choose **Open my Naver Mail** on Home, then **Connect an AI agent** inside the mailbox to configure the live connection, then start a new chat.                    |

## Resume within 15 minutes

Use the same computer and OS account. Run `nmail-mcp start --lang en` (`nmail-mcp.cmd start --lang en` in Windows Command Prompt). On Home, choose **Open my Naver Mail** or **Open practice mailbox**. Inside the mailbox, choose **Review requests and undo**. Check the expiry time. Select a request and choose **Review details** or **Discard request**. After 10 minutes you have 5 minutes left. If a request expired, check Naver before requesting it again.

## Disconnect or uninstall

1. Close the AI and mail connections. Remove any imported ChatGPT plugins separately. If you added JSON to another app, remove only its `naver-mail` entry. Reopen the app and choose **Disconnect on this computer** on Home. Read the confirmation prompt and enter `1` to remove local credentials and pending requests. Your Naver messages stay intact.
2. [Revoke the app password](NAVER.en.md) on Naver. Remove any separate copies you configured on other devices or Vercel.
3. On Windows and Linux, follow the [npm removal guide](NPM.md). On Mac, run `brew uninstall chaeho95/naver-mail-mcp/naver-mail-mcp`. In your home folder, **.nmail-ip** holds credentials, drafts, keys and certificates. **.nmail-keys** holds the decryption key. Keep the key while you need the data. On Windows, enter `%USERPROFILE%` in the File Explorer address bar. Show hidden files with Command + Shift + period on Mac or Ctrl + H in a Linux file manager. Check whether you still need remote keys or certificates. Move only the dedicated folders you no longer use to Trash. Check the AI workspace for personal files before removing it.
