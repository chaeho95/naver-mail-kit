// 서버가 소유자에게 직접 보내는 메일의 공통 화면이다. 글자 본문과 화면을 같은 내용으로 만든다.
// 네이버 웹메일은 <style>을 지우므로 모양은 모두 인라인으로 쓴다. 링크, 이미지, 첨부파일은 넣지 않는다.
export type Email = {
  label: string;
  urgent?: boolean;
  title: string;
  // 메일 목록과 잠금 화면에 먼저 보일 수 있다. 인증번호는 code에만 넣는다.
  lines: string[];
  code?: string;
  facts?: [name: string, value: string][];
  counts?: [name: string, value: number][];
  care?: { title: string; lines: string[] };
  english: { title: string; lines: string[] };
};

const footer = {
  ko: '내 서버가 내 네이버 계정으로 나에게만 보낸 메일입니다. 링크와 첨부파일은 넣지 않습니다. 비슷한 메일에 링크가 있다면 누르지 마세요.',
  en: 'Your own server sent this from your Naver account to you alone. It never includes links or attachments. Do not open links in similar emails.',
};
const font =
  "font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;word-break:keep-all;overflow-wrap:break-word;";

const number = (value: number) => value.toLocaleString('ko-KR');
const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function table(rows: string, style = '', width = '100%') {
  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="' +
    width +
    '" style="border-collapse:separate;border-spacing:0;' +
    style +
    '">' +
    rows +
    '</table>'
  );
}
const cell = (content: string, style: string, attributes = '') =>
  '<td ' + attributes + ' style="' + font + style + '">' + content + '</td>';
const block = (content: string, style: string) =>
  '<tr>' + cell(content, 'padding:0 28px;' + style) + '</tr>';
const text = (value: string, style: string) =>
  '<div style="' + font + style + '">' + escape(value) + '</div>';
const paragraphs = (lines: string[], style: string) =>
  lines.map((line, i) => text(line, style + (i ? 'margin-top:6px;' : ''))).join('');

// 이미지는 막히거나 첨부파일로 보일 수 있어 로고를 표와 배경색으로 그린다.
function logo() {
  const flap = (corner: string) =>
    '<td width="14" height="12" style="width:14px;height:12px;padding:0;font-size:0;line-height:0;background-color:#a9efc8;background-image:linear-gradient(to top ' +
    corner +
    ',#ffffff 43%,#0a6b4f 43%,#0a6b4f 57%,#a9efc8 57%)">&nbsp;</td>';
  const handle =
    '<div style="width:8px;height:4px;margin:0 auto;border:3px solid #ffffff;border-bottom:0;border-radius:5px 5px 0 0;font-size:0;line-height:0">&nbsp;</div>';
  const envelope = table(
    '<tr>' +
      flap('right') +
      flap('left') +
      '</tr><tr><td colspan="2" height="7" style="height:7px;padding:0;font-size:0;line-height:0">&nbsp;</td></tr>',
    'width:28px;margin:0 auto;background-color:#ffffff;border-radius:4px;overflow:hidden;',
    '28',
  );
  return table(
    '<tr><td align="center" valign="top" height="40" style="height:40px;padding:7px 0 0;box-sizing:border-box;font-size:0;line-height:0">' +
      handle +
      envelope +
      '</td></tr>',
    'width:40px;height:40px;background-color:#0a6b4f;border-radius:11px;',
    '40',
  );
}

function header(label: string) {
  return (
    '<tr>' +
    cell(
      table(
        '<tr>' +
          cell(logo(), 'width:40px;', 'width="40"') +
          cell(
            'Naver Mail Kit',
            'padding-left:12px;font-size:17px;line-height:24px;font-weight:700;color:#ffffff;',
          ) +
          cell(
            escape(label),
            'font-size:13px;line-height:20px;color:#a9efc8;white-space:nowrap;',
            'align="right"',
          ) +
          '</tr>',
      ),
      'padding:18px 28px;background-color:#0b3026;border-radius:15px 15px 0 0;',
    ) +
    '</tr>'
  );
}

function details({ code, facts, counts }: Email) {
  const parts = [];
  if (code)
    parts.push(
      table(
        '<tr>' +
          cell(
            escape(code),
            'padding:22px 8px 22px 18px;background-color:#eaf6f0;border:1px solid #b9cbc4;border-radius:12px;font-size:38px;line-height:46px;font-weight:700;letter-spacing:10px;color:#07513c;',
            'align="center"',
          ) +
          '</tr>',
      ),
    );
  if (counts)
    parts.push(
      table(
        '<tr>' +
          counts
            .map(([name, value], i) =>
              cell(
                text(
                  number(value),
                  'font-size:21px;line-height:30px;font-weight:700;color:#10241f;',
                ) + text(name, 'margin-top:2px;font-size:13px;line-height:20px;color:#5b6b66;'),
                'padding:16px 4px;' + (i ? 'border-left:1px solid #dde6e2;' : ''),
                'align="center" width="33%"',
              ),
            )
            .join('') +
          '</tr>',
        'background-color:#f6f9f7;border:1px solid #dde6e2;border-radius:12px;',
      ),
    );
  if (facts)
    parts.push(
      table(
        facts
          .map(([name, value], i) => {
            const line = i ? 'border-top:1px solid #dde6e2;' : '';
            return (
              '<tr>' +
              cell(
                escape(name),
                'padding:12px 16px;font-size:13px;line-height:22px;color:#5b6b66;white-space:nowrap;' +
                  line,
                'valign="top" width="1"',
              ) +
              cell(
                escape(value),
                'padding:12px 16px 12px 0;font-size:14px;line-height:22px;font-weight:600;color:#10241f;' +
                  line,
              ) +
              '</tr>'
            );
          })
          .join(''),
        'background-color:#f6f9f7;border:1px solid #dde6e2;border-radius:12px;',
      ),
    );
  return parts.map((part) => block(part, 'padding-top:20px;')).join('');
}

function screen(email: Email) {
  const { label, urgent, title, lines, care, english } = email;
  const card = table(
    header(label) +
      (urgent
        ? block(
            '<span style="display:inline-block;padding:3px 10px;border:1px solid #efd9ad;border-radius:999px;background-color:#fff8eb;font-size:12px;line-height:18px;font-weight:700;color:#6a4108">확인 필요</span>',
            'padding-top:26px;',
          )
        : '') +
      block(
        text(title, 'font-size:22px;line-height:31px;font-weight:700;color:#10241f;') +
          paragraphs(lines, 'margin-top:10px;font-size:15px;line-height:25px;color:#33443f;'),
        'padding-top:' + (urgent ? '12' : '28') + 'px;',
      ) +
      details(email) +
      (care
        ? block(
            table(
              '<tr>' +
                cell(
                  text(
                    care.title,
                    'font-size:14px;line-height:22px;font-weight:700;color:#6a4108;',
                  ) +
                    paragraphs(
                      care.lines,
                      'margin-top:6px;font-size:14px;line-height:23px;color:#6a4108;',
                    ),
                  'padding:16px 18px;background-color:#fff8eb;border:1px solid #efd9ad;border-radius:12px;',
                ) +
                '</tr>',
            ),
            'padding-top:16px;',
          )
        : '') +
      block(
        '<div lang="en" style="padding-top:18px;border-top:1px solid #dde6e2">' +
          text(english.title, 'font-size:13px;line-height:21px;font-weight:700;color:#33443f;') +
          paragraphs(
            english.lines,
            'margin-top:4px;font-size:13px;line-height:21px;color:#5b6b66;',
          ) +
          '</div>',
        'padding-top:26px;padding-bottom:28px;',
      ),
    'max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #dde6e2;border-radius:16px;',
  );
  const notes =
    '<div style="max-width:504px;margin:16px auto 0;padding:0 16px;text-align:left">' +
    text(footer.ko, 'font-size:12px;line-height:19px;color:#5b6b66;') +
    '<div lang="en">' +
    text(footer.en, 'margin-top:4px;font-size:12px;line-height:19px;color:#5b6b66;') +
    '</div></div>';
  return (
    '<!doctype html><html lang="ko"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">' +
    '<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">' +
    '<title>' +
    escape(title) +
    '</title></head><body style="margin:0;padding:0;background-color:#eef4f1">' +
    '<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#eef4f1">' +
    escape(lines.join(' ')) +
    '</div>' +
    table(
      '<tr>' + cell(card + notes, 'padding:24px 12px 32px;', 'align="center"') + '</tr>',
      'background-color:#eef4f1;',
    ) +
    '</body></html>'
  );
}

function plain({ title, lines, code, facts, counts, care, english }: Email) {
  return [
    [title, ...lines],
    [code],
    (facts ?? []).map(([name, value]) => name + ': ' + value),
    (counts ?? []).map(([name, value]) => name + ': ' + number(value)),
    care ? [care.title, ...care.lines] : [],
    [english.title, ...english.lines],
    [footer.ko, footer.en],
  ]
    .map((part) => part.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n');
}

export const renderEmail = (email: Email) => ({ text: plain(email), html: screen(email) });
