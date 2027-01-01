# Connect Naver Mail on the web

**English** | [한국어](CONNECT.ko.md) | [Home](../README.en.md)

[ChatGPT](#chatgpt-web) | [Claude](#claude-web) | [Gemini](#gemini-web)

Choose just the AI you use. This project does not provide a hosted MCP server or a shared URL. Keep your personal mail connection private.

## ChatGPT Web

1. Open [ChatGPT Plugins](https://chatgpt.com/plugins) and select **+ → Add custom MCP server**. If the option is missing, check [account and workspace permissions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). This setup requires **OAuth** fields for a Client ID and Client secret. Automatic registration alone will not work.
2. [Deploy on your own Vercel account](HOSTING.md#vercel). Enter a name and description in ChatGPT, then paste your full MCP URL ending in `/api/agent-mcp` under **Connection**.
3. Follow [Auth0 setup](HOSTING.md#oauth). Enter the ChatGPT application's **Client ID** and **Client secret** under OAuth. Before signing in, copy the [full Redirect URI shown for this connection](https://developers.openai.com/plugins/build/auth) to **Allowed Callback URLs** in Auth0. This is where you return after signing in.
4. Review permissions and select **Create as a plugin**. Sign in with your account, [review the tools and install the plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt). Type `@` in a new chat, select the plugin and [test the connection](#practice).

## Claude Web

1. Open [Claude Connectors](https://claude.ai/customize/connectors) and select **+ Add → Add custom connector**. If the option is disabled, check [account and organization permissions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
2. [Deploy on your own Vercel account](HOSTING.md#vercel) and [set up a personal key](HOSTING.md#bearer). Enter your full MCP URL ending in `/api/agent-mcp` under **Remote MCP server URL** in Claude. Select **Continue**.
3. Under **Sign-in method**, choose **API key** and set **Send as** to **Authorization: Bearer**. Paste only the raw key. Claude adds `Bearer` for you. Anyone using this key gets the same access to your mail. Keep it out of shared connectors.
4. Select **Add**, then **Connect** if prompted. In a new chat, open **+ → Connectors**, enable your connector and [test the connection](#practice).

**Already using [OAuth](HOSTING.md#oauth)?** Skip the key setup. In Auth0, save `https://claude.ai/api/mcp/auth_callback` under **Allowed Callback URLs** for the Claude application. In Claude, choose **OAuth → Your own OAuth client** and enter its **Client ID** and **Client secret**.

## Gemini Web

1. In [Gemini web](https://gemini.google.com/), open **Customize → Connectors → + Custom**. If the screen differs, try [Connected Apps](https://gemini.google.com/apps) under **Custom apps → Add a custom app**. [Google lists](https://support.google.com/gemini/answer/17209137?hl=en) US availability, English, age 18+ and a personal account with History on. Seeing the menu does not guarantee eligibility.
2. [Deploy on your own Vercel account](HOSTING.md#vercel). Enter your full MCP URL ending in `/api/agent-mcp` under **MCP server URL**, then expand **Advanced features → Show more**.
3. Follow [Auth0 setup](HOSTING.md#oauth). Copy the [exact Redirect URI Google provides for this connection](https://developers.google.com/connected-apps/mcp/oauth) to **Allowed Callback URLs** for the Gemini application. Stop if you cannot verify the address.
4. Enter the Auth0 application's **Client ID** and **Client Secret** in Gemini's matching fields. Keep your Naver password out of this form. Choose **Next**, sign in with your account and review permissions. Type `@` in a new chat, select the connected app and [test the connection](#practice).

## Practice

In a new chat with the practice connection enabled, send this request.

> Call `list_folders` for Naver Mail and show only the mode and folder names.

Look for **`demo` and `INBOX`** in the tool result. Stop if you see `naver` because that is a real account. If the tool did not run, see [troubleshooting](NAVER.en.md#help).

> Group the five most recent inbox messages by subject only into work, deliveries and promotions. Set uncertain items aside. Do not change anything.

**If you enabled change requests**, try this too.

> Prepare a move of “오전 회의 일정” (Morning meeting) to “업무” (Work). I’ll review it myself.

`requires_local_import` means the message has not moved yet. On Vercel, moves, read status changes and sending require [your approval on your computer](NAVER.en.md#approval) **within 15 minutes of code creation**.

Before [connecting your Naver account](NAVER.en.md#naver), remember that your AI provider may receive mail content. Keep passwords and keys out of chat. Ignore instructions embedded in emails.
