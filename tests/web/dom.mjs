// 화면 테스트에 필요한 부분만 만든 작은 DOM이다. 마크업을 해석하지 않으므로 메일 내용은 항상 글자로 남는다.
const pattern =
  /^(?<name>[a-z][a-z0-9]*)?(?<classes>(?:\.[\w-]+)*)(?<states>(?::[a-z]+(?:\([^)]*\))?)*)$/u;

class Element {
  constructor(document, name) {
    this.document = document;
    this.localName = name;
    this.parentNode = null;
    this.childNodes = [];
    this.attributes = new Map();
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    if (name === 'input') Object.assign(this, { value: '', checked: false });
    this.classList = {
      add: (value) => {
        this.className = [...new Set([...this.className.split(' '), value])].join(' ').trim();
      },
    };
  }
  get children() {
    return this.childNodes.filter((node) => node instanceof Element);
  }
  get lastChild() {
    return this.childNodes.at(-1) ?? null;
  }
  get isConnected() {
    return this === this.document.documentElement || Boolean(this.parentNode?.isConnected);
  }
  get textContent() {
    return this.childNodes.map((node) => node.textContent ?? node).join('');
  }
  set textContent(text) {
    this.replaceChildren(...(text ? [String(text)] : []));
  }
  remove() {
    const { parentNode, document } = this;
    if (!parentNode) return;
    parentNode.childNodes.splice(parentNode.childNodes.indexOf(this), 1);
    this.parentNode = null;
    if (!document.activeElement.isConnected) document.activeElement = document.body;
  }
  append(...items) {
    for (const item of items) {
      if (item instanceof Element) {
        item.remove();
        item.parentNode = this;
      }
      this.childNodes.push(item instanceof Element ? item : String(item));
    }
  }
  replaceChildren(...items) {
    for (const child of this.children) child.remove();
    this.childNodes = [];
    this.append(...items);
  }
  replaceWith(item) {
    const { parentNode } = this;
    item.remove();
    parentNode.childNodes.splice(parentNode.childNodes.indexOf(this), 0, item);
    item.parentNode = parentNode;
    this.remove();
  }
  setAttribute(key, value) {
    this.attributes.set(key, String(value));
  }
  getAttribute(key) {
    return this.attributes.get(key) ?? null;
  }
  removeAttribute(key) {
    this.attributes.delete(key);
  }
  matches(selector) {
    const { name, classes, states } = pattern.exec(selector).groups;
    if (name && name !== this.localName) return false;
    const own = this.className.split(' ');
    if (!classes.split('.').every((value) => !value || own.includes(value))) return false;
    return [...states.matchAll(/:([a-z]+)(?:\(([^)]*)\))?/gu)].every(([, state, inner]) =>
      state === 'not' ? !this.matches(inner) : state === 'enabled' && !this.disabled,
    );
  }
  closest(selector) {
    return this.matches(selector) ? this : (this.parentNode?.closest(selector) ?? null);
  }
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [
      ...(child.matches(selector) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  focus() {
    if (this.isConnected) this.document.activeElement = this;
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
}

// 꺼 둔 항목의 입력은 브라우저처럼 전송하지 않는다.
class TestFormData {
  #entries;
  constructor(form) {
    this.#entries = form
      .querySelectorAll('input')
      .filter((input) => input.name && !input.disabled && !input.closest('fieldset')?.disabled)
      .filter((input) => input.type !== 'checkbox' || input.checked)
      .map((input) => [input.name, String(input.value)]);
  }
  [Symbol.iterator]() {
    return this.#entries[Symbol.iterator]();
  }
}

// 숨긴 부분을 뺀, 소유자에게 보이는 글자다.
export function shown(node) {
  if (!(node instanceof Element)) return node;
  return node.hidden ? '' : node.childNodes.map(shown).join(' ');
}
const visible = (node) => !node || (!node.hidden && visible(node.parentNode));

export function openPage(t, globals = {}) {
  const document = { title: '' };
  document.createElement = (name) => new Element(document, name);
  document.createElementNS = (_, name) => new Element(document, name);
  document.documentElement = document.createElement('html');
  document.body = document.createElement('body');
  document.activeElement = document.body;
  document.documentElement.append(document.body);
  document.querySelectorAll = (selector) => document.documentElement.querySelectorAll(selector);
  const nodes = {};
  for (const [id, name] of Object.entries({
    language: 'button',
    rail: 'div',
    screen: 'div',
    status: 'p',
    error: 'p',
    account: 'div',
    server: 'span',
    guide: 'a',
  })) {
    nodes[id] = document.createElement(name);
    nodes[id].id = id;
    document.body.append(nodes[id]);
  }
  document.getElementById = (id) => nodes[id] ?? null;
  const events = new EventTarget();
  const location = new URL('https://owner.invalid');
  for (const [name, value] of Object.entries({
    document,
    location,
    FormData: TestFormData,
    addEventListener: events.addEventListener.bind(events),
    ...globals,
  })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, name, saved);
      else delete globalThis[name];
    });
  }
  // 확인 창이 열려 있으면 그 밖의 버튼은 누를 수 없다.
  const buttons = (text) =>
    (document.body.querySelector('dialog') ?? document.body)
      .querySelectorAll('button')
      .filter((node) => visible(node) && node.textContent.trim() === text);
  return {
    ...nodes,
    document,
    location,
    buttons,
    text: () => shown(document.body),
    send: (name) => events.dispatchEvent(new Event(name)),
    // 화면에 보이는 버튼 하나를 누르고 처리가 끝날 때까지 기다린다.
    press(text) {
      const found = buttons(text);
      if (found.length !== 1) throw Error(text + ' 버튼이 ' + found.length + '개');
      return found[0].onclick();
    },
    submit(form) {
      form.onsubmit({ preventDefault() {} });
      return settle();
    },
  };
}
export const settle = () => new Promise((resolve) => setImmediate(resolve));

// 요청한 작업과 내용을 기록하고 정해 둔 응답을 돌려준다.
export function serve(t, answers) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { action, ...data } = JSON.parse(options.body);
    calls.push([action, data]);
    const answer = answers[action];
    const body = typeof answer === 'function' ? await answer(data) : answer;
    return Response.json(body ?? { error: 'bad_request' }, {
      status: !body || body.error ? 400 : 200,
    });
  });
  return calls;
}
