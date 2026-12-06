// The Busy browser's page (shared/busy-browser.js): what the pins put on the page. The pins are saved with the
// folder's settings, and a folder can sit on a shared drive, so nothing in them is trusted as HTML or as an address.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness.js');

async function browserPage(pins) {
  let main = null; const opened = [];
  const win = load(['shared/core.js'], { page: '/Users/someone/Busy/browser.html', before: (w) => {
    const find = w.document.querySelector.bind(w.document);
    w.document.querySelector = (sel) => (sel === '#main' ? (main = main || w.document.createElement('main')) : find(sel));
    w.document.body.dataset.part = 'browser';
  } });
  const { BW } = win;
  BW.useDriver(BW.drivers.memory({ settings: [{ id: 'settings', browserPins: pins }] }));
  BW.settings = Object.assign(await BW.store.settings(), { browserPins: pins });
  BW.boot = (o) => { win.ready = o.onReady; };
  BW.route = () => {};
  BW.openUrl = (u) => opened.push(u);
  win.MutationObserver = function () { this.observe = () => {}; };
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'shared', 'busy-browser.js'), 'utf8'), win, { filename: 'busy-browser.js' });
  await win.ready();
  return { win, BW, main, opened };
}

test('a pin\'s emoji and name reach the page as text, never as HTML', async () => {
  const { main } = await browserPage([{ site: '', name: '<img src=x onerror=alert(1)>', emoji: '<b>x', url: 'https://example.com/' }]);
  assert.ok(main.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(main.innerHTML.includes('&lt;b&gt;x'));
  assert.ok(!/<img|<b>x/.test(main.innerHTML));
});

test('the free Browser page holds nothing about AI keys; the steps beside the Claude Console come with the AI client', async () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'shared', 'busy-browser.js'), 'utf8');
  assert.ok(!/API key|connectGuide|paste it/i.test(src), 'no key words in the free page');
  const { win, BW } = await browserPage([]);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'shared', 'ai.js'), 'utf8'), win, { filename: 'ai.js' });
  assert.equal(BW.ai.connectCard.html('https://console.anthropic.com/settings/keys'), '', 'only while the owner follows the connect steps');
  win.sessionStorage.setItem('bw.connectGuide', JSON.stringify({ who: '<i>Olaf', back: 'apps/olaf/index.html' }));
  const card = BW.ai.connectCard.html('https://console.anthropic.com/settings/keys');
  assert.ok(card.includes('I have my key: paste it') && card.includes('&lt;i&gt;Olaf') && !card.includes('<i>Olaf'));
  assert.equal(BW.ai.connectCard.html('https://anthropic.com.example.org/'), '', 'only on Anthropic\'s own sites');
});
