#!/usr/bin/env node
/**
 * 2027 初一到初五外帶烤雞價與年節確認字句（離線；不連 Apps Script）。
 * Usage: node tools/test-cny2027-takeout-chicken-price.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const faq = readFileSync(join(root, 'faq.html'), 'utf8');
const failures = [];
const assert = (cond, message) => { if (!cond) failures.push(message); };

function extractFn(src, name) {
    const start = src.indexOf(`function ${name}(`);
    if (start < 0) throw new Error(`Missing ${name}`);
    let i = src.indexOf('{', start);
    let depth = 0;
    for (; i < src.length; i += 1) {
        if (src[i] === '{') depth += 1;
        else if (src[i] === '}') {
            depth -= 1;
            if (depth === 0) return src.slice(start, i + 1);
        }
    }
    throw new Error(`Unclosed ${name}`);
}

const leftover = '外帶烤雞與單點照常可在官網預訂';
assert(!html.includes(leftover), 'index.html 不可殘留舊句「外帶烤雞與單點照常可在官網預訂」');
assert(!faq.includes(leftover), 'faq.html 不可殘留舊句「外帶烤雞與單點照常可在官網預訂」');

const confirmCopy = '初一到初五的外帶烤雞與單點可在官網送出預訂，需等店員核對確認後才算成立';
assert(html.includes(confirmCopy), '首頁年節區塊與送出提示需寫待店員核對確認');
assert((html.match(new RegExp(confirmCopy, 'g')) || []).length >= 2, '首頁兩處都要換成待店員確認字句');
assert((faq.match(new RegExp(confirmCopy, 'g')) || []).length >= 2, 'FAQ 可見文字與 JSON-LD 都要換成待店員確認字句');

assert(html.includes('預約限定甕窯雞（烤雞）：NT$1,000／隻；初一到初五（2027/2/6–2/10）NT$1,200／隻'), '菜單外帶烤雞平時價保留並補年節價');
assert(html.includes('NT$1,000／隻（初一到初五 NT$1,200／隻）'), '外帶表單招牌烤雞標價');
assert(html.includes('data-item="桶仔雞" data-label="甕窯雞" data-price="1000"'), '烤雞 data-price 仍為平時價 1000');
assert(html.includes('id="takeoutCnyChickenNote"'), '小計旁有年節烤雞價提示');
assert(html.includes('初一到初五外帶烤雞 NT$1,200／隻'), '年節烤雞價提示文字');

const menuOffer = html.match(/"name": "預約限定甕窯雞（烤雞）"[\s\S]*?"price": "(\d+)"[\s\S]*?"price": "(\d+)"/);
assert(menuOffer && menuOffer[1] === '1000' && menuOffer[2] === '1000', '首頁 Menu JSON-LD 甕窯雞仍為平時價 1000');

assert(html.includes('加購預約限定甕窯雞：第2隻起 NT$1,000／隻'), '內用加購烤雞價不改');
assert(html.includes('含雞以外的加購；第2隻起每隻 NT$1,000'), '內用表單加購烤雞價不改');
assert(html.includes('甕窯雞油（一盒 220cc）：NT$50／盒'), '甕窯雞油價格不改');
assert(!html.includes('隨雞附贈') && !html.includes('雞油要加價'), '不可寫雞油附贈或加價');
assert(html.includes('除夕（2027/2/5）官網不受理外帶訂單（含單點）'), '除夕外帶不收單字句保留');
assert(faq.includes('2027 除夕 2/5 官網不受理外帶訂單'), 'FAQ 除夕外帶不收單字句保留');
assert(!html.includes('照原價') && !faq.includes('照原價'), '不寫已確認訂單照原價');

assert(faq.includes('預約限定甕窯雞（$1,000／隻；初一到初五 $1,200／隻）'), 'FAQ 可見外帶烤雞價');
assert(faq.includes('預約限定甕窯雞（1,000 元／隻；初一到初五 1,200 元／隻）'), 'FAQ JSON-LD 外帶烤雞價');
assert(faq.includes('甕窯雞油（一盒 220cc）（$50／盒）'), 'FAQ 可見雞油價不改');
assert(faq.includes('甕窯雞油（一盒 220cc）（50 元／盒）'), 'FAQ JSON-LD 雞油價不改');

assert(html.includes("dateInput.addEventListener('change'"), '取餐日期 change 仍有處理');
assert(/dateInput\.addEventListener\('change',\s*\(\)\s*=>\s*\{[\s\S]*?updateTakeoutSummary\(\);/.test(html), '換取餐日期要重算外帶小計');

let selectedDate = '';
const fakeChicken = {
    getAttribute(name) {
        if (name === 'data-price') return '1000';
        if (name === 'data-item') return '桶仔雞';
        return null;
    },
};
const fakeNoodle = {
    getAttribute(name) {
        if (name === 'data-price') return '350';
        if (name === 'data-item') return '炒米粉';
        return null;
    },
};
const { isCnyTakeoutChickenDate, takeoutItemUnitPrice } = new Function(
    'document',
    `${extractFn(html, 'isCnyTakeoutChickenDate')}\n${extractFn(html, 'takeoutItemUnitPrice')}\nreturn { isCnyTakeoutChickenDate, takeoutItemUnitPrice };`,
)({
    getElementById(id) {
        return id === 'date' ? { value: selectedDate } : null;
    },
});

assert(isCnyTakeoutChickenDate('2027-02-06') === true, '初一是年節烤雞價日期');
assert(isCnyTakeoutChickenDate('2027-02-08') === true, '初三是年節烤雞價日期');
assert(isCnyTakeoutChickenDate('2027-02-10') === true, '初五是年節烤雞價日期');
assert(isCnyTakeoutChickenDate('2027-02-05') === false, '除夕不是年節烤雞價日期');
assert(isCnyTakeoutChickenDate('2027-02-11') === false, '初六不是年節烤雞價日期');
assert(isCnyTakeoutChickenDate('2027-01-15') === false, '平時日期不是年節烤雞價');
assert(isCnyTakeoutChickenDate('') === false, '未選日期不是年節烤雞價');

selectedDate = '';
assert(takeoutItemUnitPrice(fakeChicken) === 1000, '未選日期烤雞仍 1000');
selectedDate = '2027-01-15';
assert(takeoutItemUnitPrice(fakeChicken) === 1000, '平時烤雞 1000');
assert(takeoutItemUnitPrice(fakeNoodle) === 350, '平時其他品項不變');
selectedDate = '2027-02-05';
assert(takeoutItemUnitPrice(fakeChicken) === 1000, '除夕不改烤雞單價計算');
selectedDate = '2027-02-06';
assert(takeoutItemUnitPrice(fakeChicken) === 1200, '初一烤雞 1200');
selectedDate = '2027-02-08';
assert(takeoutItemUnitPrice(fakeChicken) === 1200, '初三烤雞 1200');
assert(takeoutItemUnitPrice(fakeNoodle) === 350, '年節其他品項不變');
selectedDate = '2027-02-10';
assert(takeoutItemUnitPrice(fakeChicken) === 1200, '初五烤雞 1200');
selectedDate = '2027-02-11';
assert(takeoutItemUnitPrice(fakeChicken) === 1000, '初六烤雞回到 1000');

if (failures.length) {
    console.error('FAIL');
    failures.forEach((line) => console.error(' -', line));
    process.exit(1);
}
console.log('cny2027 takeout chicken price OK');
