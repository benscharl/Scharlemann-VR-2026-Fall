import * as cg from "../render/core/cg.js";
import { G2 } from "../util/g2.js";
import { fetchWikipediaArticle } from "../fetchWikipediaArticle.js";
import bookList from "./roomBooks.js";
import { addSnowBoard } from "./roomSnowBoard.js";

const FT = 0.3048;
const W = 9 * FT, D = 6 * FT, H = 9 * FT;
const hw = W / 2, hd = D / 2;
const TX_CLOCK = 1, TX_DATE = 2, TX_SPINES = 3, TX_PAGE = 4, TX_SNOW = 5;

const CASE_DEPTH = .28;
const CASE_W = 1.3;
const CASE_X = -hw + CASE_DEPTH / 2;
const SHELF_TOPS = [1.70, 1.32, .94, .56, .18];
const CASE_TOP = 2.08;
const BOARD = .02;
const BOOK_D = .17;
const GAP = .004;
const OPEN_DIST = .15;

const PALETTE = [[.55, .10, .10], [.10, .25, .50], [.10, .40, .20], [.45, .30, .10],
[.30, .12, .40], [.12, .35, .38], [.20, .20, .22], [.60, .40, .15]];
let hash = n => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let layoutBooks = () => {
    let books = [], row = 0;
    let zLeft = -CASE_W / 2 + BOARD + .01, z = zLeft, zMax = CASE_W / 2 - BOARD - .01;
    for (let i = 0; i < bookList.length; i++) {
        let entry = typeof bookList[i] == 'string' ? { title: bookList[i] } : bookList[i];
        let w = .035 + .025 * hash(i);
        let h = .21 + .06 * hash(i + 100);
        if (z + w > zMax) {
            row++;
            z = zLeft;
        }
        if (row >= SHELF_TOPS.length) {
            console.warn('room.js: the bookcase is full, so "' + entry.title + '" and later books are not shown.');
            break;
        }
        books.push({
            title: entry.title,
            label: (entry.label || entry.title).toUpperCase(),
            rgb: entry.color || PALETTE[Math.floor(hash(i + 200) * PALETTE.length)],
            w, h,
            slot: [-hw + .02 + BOOK_D / 2, SHELF_TOPS[row] + h / 2, z + w / 2],
        });
        z += w + GAP;
    }
    return books;
};

const BOOKS = layoutBooks();
const SWITCH_POS = [hw - .015, 1.2, .55];
const DIMMER_POS = [hw - .015, 1.2, .42];
const DIMMER_RANGE = .08;

window.roomState = {
    lightOn: true,
    dimmer: .8,
    open: -1,
    pulled: -1,
    pos: [0, 1.5, 0],
    yaw: 0,
    page: 0,
};

export const init = async model => {

    let broadcast = () => server.broadcastGlobal('roomState');
    let tinted = [];
    let tint = (node, rgb) => { tinted.push({ node, rgb }); return node; };

    let brightness = () => roomState.lightOn ? .3 + .7 * roomState.dimmer : .12;
    let wallRGB = [.85, .82, .74], t = .01;

    tint(model.add('cube').move(0, -t, 0).scale(hw, t, hd), [.45, .30, .18]);
    tint(model.add('cube').move(0, H + t, 0).scale(hw, t, hd), [.92, .92, .90]);
    tint(model.add('cube').move(0, H / 2, -hd - t).scale(hw, H / 2, t), wallRGB);
    tint(model.add('cube').move(0, H / 2, hd + t).scale(hw, H / 2, t), wallRGB);
    tint(model.add('cube').move(-hw - t, H / 2, 0).scale(t, H / 2, hd), [.78, .80, .74]);
    tint(model.add('cube').move(hw + t, H / 2, 0).scale(t, H / 2, hd), [.78, .80, .74]);

    let bb = .05, bt = .008, boardRGB = [.95, .95, .92];
    tint(model.add('cube').move(0, bb, -hd + bt).scale(hw, bb, bt), boardRGB);
    tint(model.add('cube').move(0, bb, hd - bt).scale(hw, bb, bt), boardRGB);
    tint(model.add('cube').move(-hw + bt, bb, 0).scale(bt, bb, hd), boardRGB);
    tint(model.add('cube').move(hw - bt, bb, 0).scale(bt, bb, hd), boardRGB);

    tint(model.add('tubeY').move(0, H - .01, 0).scale(.12, .01, .12), [.3, .3, .3]);
    tint(model.add('tubeY').move(0, H - .15, 0).scale(.006, .14, .006), [.2, .2, .2]);
    tint(model.add('coneY').move(0, H - .32, 0).scale(.18, .08, .18), [.15, .25, .20]);
    let bulb = model.add('sphere').move(0, H - .36, 0).scale(.06);
    let glow = model.add('sphere').move(0, H - .36, 0).scale(.14);

    let clockG2 = new G2(false, 512);
    model.txtrSrc(TX_CLOCK, clockG2.getCanvas());
    tint(model.add('tubeZ').move(-.6, 1.95, -hd + .015).scale(.24, .24, .015), [.35, .22, .12]);
    tint(model.add('square').move(-.6, 1.95, -hd + .031).scale(.22).txtr(TX_CLOCK), [1, 1, 1]);

    clockG2.render = function () {
        let c = a => Math.cos(2 * Math.PI * a), s = a => Math.sin(2 * Math.PI * a);
        this.setColor('#f8f4e8').fillOval(-1, -1, 2, 2);
        this.setColor('#222');
        for (let n = 0; n < 60; n++) {
            let r0 = n % 5 ? .90 : .82;
            this.lineWidth(n % 5 ? .006 : .016).line([r0 * s(n / 60), r0 * c(n / 60)], [.96 * s(n / 60), .96 * c(n / 60)]);
        }
        this.textHeight(.13);
        for (let n = 1; n <= 12; n++)
            this.text('' + n, .68 * s(n / 12), .68 * c(n / 12), 'center');

        let now = new Date();
        let sec = now.getSeconds() + now.getMilliseconds() / 1000;
        let min = now.getMinutes() + sec / 60;
        let hr = now.getHours() % 12 + min / 60;
        let hand = (a, len, w, color) => {
            this.setColor(color).lineWidth(w);
            this.line([-.12 * len * s(a), -.12 * len * c(a)], [len * s(a), len * c(a)]);
        };
        hand(hr / 12, .48, .035, '#222');
        hand(min / 60, .72, .022, '#222');
        hand(sec / 60, .82, .008, '#c01010');
        this.setColor('#c01010').fillOval(-.04, -.04, .08, .08);
    }

    let calG2 = new G2(false, 512, 256);
    model.txtrSrc(TX_DATE, calG2.getCanvas());
    tint(model.add('cube').move(.35, 1.95, -hd + .006).scale(.31, .16, .004), [.25, .25, .28]);
    tint(model.add('square').move(.35, 1.95, -hd + .011).scale(.3, .15, 1).txtr(TX_DATE), [1, 1, 1]);

    calG2.render = function () {
        let now = new Date();
        let pad = n => (n < 10 ? '0' : '') + n;
        let date = pad(now.getDate()) + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getFullYear() % 100);
        this.setColor('#fdfdfb').fillRect(-1, -1, 2, 2);
        this.setColor('#222').textHeight(.45).text(date, 0, 0, 'center');
    }

    let updateSnowBoard = addSnowBoard(model, {
        G2, tint, txtr: TX_SNOW, pos: [0, 1.55, hd - .025], yaw: Math.PI, width: 1.6,
    });

    let woodRGB = [.40, .26, .15], darkWoodRGB = [.30, .19, .11];
    let caseH = CASE_TOP + BOARD;
    tint(model.add('cube').move(-hw + .005, caseH / 2, 0).scale(.005, caseH / 2, CASE_W / 2), darkWoodRGB);
    for (let side of [-1, 1])
        tint(model.add('cube').move(CASE_X, caseH / 2, side * (CASE_W / 2 - BOARD / 2))
            .scale(CASE_DEPTH / 2, caseH / 2, BOARD / 2), woodRGB);
    for (let y of [...SHELF_TOPS, CASE_TOP + BOARD])
        tint(model.add('cube').move(CASE_X, y - BOARD / 2, 0).scale(CASE_DEPTH / 2, BOARD / 2, CASE_W / 2), woodRGB);

    tint(model.add('tubeY').move(CASE_X, CASE_TOP + BOARD + .06, .4).scale(.05, .06, .05), [.75, .40, .25]);
    tint(model.add('sphere').move(CASE_X, CASE_TOP + BOARD + .16, .4).scale(.08, .07, .08), [.15, .45, .15]);

    const CELL_W = 128, CELL_H = 512, ATLAS_COLS = 16;
    let atlas = document.createElement('canvas');
    atlas.width = CELL_W * ATLAS_COLS;
    atlas.height = CELL_H * Math.max(1, Math.ceil(BOOKS.length / ATLAS_COLS));
    let actx = atlas.getContext('2d');

    BOOKS.forEach((book, i) => {
        let x = (i % ATLAS_COLS) * CELL_W, y = (i / ATLAS_COLS >> 0) * CELL_H;
        let [r, g, b] = book.rgb.map(c => 255 * c >> 0);
        actx.fillStyle = `rgb(${r},${g},${b})`;
        actx.fillRect(x, y, CELL_W, CELL_H);
        actx.fillStyle = '#e8c870';
        actx.fillRect(x, y + 28, CELL_W, 8);
        actx.fillRect(x, y + CELL_H - 36, CELL_W, 8);

        actx.save();
        actx.translate(x + CELL_W / 2, y + CELL_H / 2);
        actx.rotate(-Math.PI / 2);
        let size = 60;
        do actx.font = 'bold ' + size + 'px Helvetica';
        while (actx.measureText(book.label).width > CELL_H - 100 && --size > 16);
        actx.fillStyle = '#f2e6c4';
        actx.textAlign = 'center';
        actx.textBaseline = 'middle';
        actx.fillText(book.label, 0, 0);
        actx.restore();

        let u0 = x / atlas.width, u1 = (x + CELL_W) / atlas.width;
        let v0 = y / atlas.height, v1 = (y + CELL_H) / atlas.height;
        clay.defineMesh('roomSpine' + i, clay.trianglesMesh([
            [-1, 1, 0, 0, 0, 1, u0, v0], [-1, -1, 0, 0, 0, 1, u0, v1], [1, -1, 0, 0, 0, 1, u1, v1],
            [-1, 1, 0, 0, 0, 1, u0, v0], [1, -1, 0, 0, 0, 1, u1, v1], [1, 1, 0, 0, 0, 1, u1, v0],
        ]));
    });
    model.txtrSrc(TX_SPINES, atlas);

    let closedBooks = BOOKS.map((book, i) => {
        let node = model.add();
        tint(node.add('cube').scale(BOOK_D / 2, book.h / 2, book.w / 2), book.rgb);
        tint(node.add('cube').move(-.004, 0, 0).scale(BOOK_D / 2 - .002, book.h / 2 - .006, book.w / 2 + .001), [.95, .92, .82]);
        tint(node.add('roomSpine' + i).move(BOOK_D / 2 + .001, 0, 0).turnY(Math.PI / 2)
            .scale(book.w / 2, book.h / 2, 1).txtr(TX_SPINES), [1, 1, 1]);
        return node;
    });

    let pageG2 = new G2(false, 1024, 640);
    model.txtrSrc(TX_PAGE, pageG2.getCanvas());
    let page = model.add();
    tint(page.add('square').scale(.3, .1875, 1).txtr(TX_PAGE), [1, 1, 1]);
    pageG2.render = function () { renderPage(this); };

    let articles = {};
    let loadArticle = i => {
        if (articles[i]) return;
        articles[i] = { text: null, pages: null };
        fetchWikipediaArticle(BOOKS[i].title, text =>
            articles[i].text = text || 'Could not load this article.');
    };

    let wrap = (ctx, text, maxPx) => {
        let lines = [];
        for (let para of text.split('\n')) {
            if (!para.trim()) continue;
            let line = '';
            for (let word of para.split(' ')) {
                let test = line ? line + ' ' + word : word;
                if (ctx.measureText(test).width > maxPx && line) {
                    lines.push(line);
                    line = word;
                }
                else
                    line = test;
            }
            lines.push(line);
            lines.push('');
        }
        return lines;
    };

    const PAGE_W = 1024, MARGIN = 60;
    const BODY_FONT = '26px Georgia, serif', LINE_H = 36;
    const BODY_TOP = 170, LINES_PER_PAGE = 11;

    let paginate = (ctx, text) => {
        ctx.font = BODY_FONT;
        let lines = wrap(ctx, text, PAGE_W - 2 * MARGIN), pages = [];
        while (lines.length) {
            while (lines[0] === '') lines.shift();
            if (lines.length)
                pages.push(lines.splice(0, LINES_PER_PAGE));
        }
        return pages.length ? pages : [[]];
    };

    let renderPage = g2 => {
        let i = roomState.open;
        if (i < 0) return;
        let article = articles[i];

        let ctx = g2.getContext();
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#f6efdc';
        ctx.fillRect(0, 0, PAGE_W, 640);
        ctx.fillStyle = '#222';
        ctx.font = 'bold 42px Georgia, serif';
        ctx.fillText(BOOKS[i].title, MARGIN, 78);
        ctx.fillStyle = '#999';
        ctx.font = '20px Helvetica';
        ctx.fillStyle = '#d8ccae';
        ctx.fillRect(MARGIN, 126, PAGE_W - 2 * MARGIN, 2);
        ctx.fillStyle = '#2a2a2a';
        ctx.font = BODY_FONT;
        if (!article || !article.text)
            ctx.fillText('Loading ...', MARGIN, BODY_TOP);
        else {
            if (!article.pages)
                article.pages = paginate(ctx, article.text);
            let p = roomState.page % article.pages.length;
            article.pages[p].forEach((line, n) => ctx.fillText(line, MARGIN, BODY_TOP + n * LINE_H));

            ctx.fillStyle = '#a89878';
            ctx.font = '20px Helvetica';
            ctx.fillText('trigger: next page    ·    drag to bookcase: put away', MARGIN, 608);
            ctx.textAlign = 'right';
            ctx.fillText('page ' + (p + 1) + ' / ' + article.pages.length, PAGE_W - MARGIN, 608);
        }
        ctx.restore();
    };

    let plateRGB = [.95, .95, .92];
    tint(model.add('cube').move(hw - .004, SWITCH_POS[1], SWITCH_POS[2]).scale(.004, .065, .042), plateRGB);
    let rocker = model.add('cube');
    tint(rocker, [.98, .98, .96]);

    tint(model.add('cube').move(hw - .004, DIMMER_POS[1], DIMMER_POS[2]).scale(.004, .11, .032), plateRGB);
    tint(model.add('cube').move(hw - .009, DIMMER_POS[1], DIMMER_POS[2]).scale(.002, DIMMER_RANGE, .004), [.25, .25, .25]);
    let knob = model.add('cube');
    tint(knob, [.9, .9, .88]);
    let dimmerLevel = model.add('cube');

    let dimmerY = () => DIMMER_POS[1] - DIMMER_RANGE + 2 * DIMMER_RANGE * roomState.dimmer;
    let headPos = () => {
        let head = clientState.head(clientID);
        return Array.isArray(head) ? head.slice(12, 15) : [0, 1.6, .5];
    };

    let faceHead = pos => {
        let h = headPos();
        return Math.atan2(h[0] - pos[0], h[2] - pos[2]);
    };

    let isOnShelf = (i, pos) => cg.distance(pos, BOOKS[i].slot) < OPEN_DIST;

    let toggleLight = () => { roomState.lightOn = !roomState.lightOn; broadcast(); };

    let setDimmer = value => { roomState.dimmer = Math.max(0, Math.min(1, value)); broadcast(); };

    let openBook = (i, pos) => {
        roomState.open = i;
        roomState.pulled = -1;
        roomState.page = 0;
        roomState.pos = pos || cg.add(BOOKS[i].slot, [.45, .2, 0]);
        roomState.yaw = faceHead(roomState.pos);
        loadArticle(i);
        broadcast();
    };

    let closeBook = () => {
        roomState.open = roomState.pulled = -1;
        broadcast();
    };

    let grab = { left: null, right: null };

    inputEvents.onPress = hand => {
        let p = inputEvents.pos(hand);
        if (!p) return;

        let best = null, bestDist = 1000;
        let consider = (dist, radius, action) => {
            if (dist < radius && dist < bestDist) { best = action; bestDist = dist; }
        };

        consider(cg.distance(p, SWITCH_POS), .08, { type: 'switch' });

        let dp = cg.subtract(p, DIMMER_POS);
        if (Math.abs(dp[0]) < .1 && Math.abs(dp[1]) < DIMMER_RANGE + .04 && Math.abs(dp[2]) < .05)
            consider(Math.abs(dp[2]), .05, { type: 'dimmer' });

        BOOKS.forEach((book, i) => {
            if (i == roomState.open) return;
            let spine = cg.add(book.slot, [BOOK_D / 2, 0, 0]);
            consider(cg.distance(p, spine), .1,
                { type: 'book', i, offset: cg.subtract(book.slot, p), start: p.slice() });
        });

        if (roomState.open >= 0)
            consider(cg.distance(p, roomState.pos), .3,
                { type: 'page', offset: cg.subtract(roomState.pos, p), start: p.slice() });

        grab[hand] = best;
        if (!best) return;
        if (best.type == 'switch') toggleLight();
        if (best.type == 'dimmer') setDimmer((p[1] - DIMMER_POS[1] + DIMMER_RANGE) / (2 * DIMMER_RANGE));
    };

    inputEvents.onDrag = hand => {
        let g = grab[hand], p = inputEvents.pos(hand);
        if (!g || !p) return;

        if (g.type == 'dimmer')
            setDimmer((p[1] - DIMMER_POS[1] + DIMMER_RANGE) / (2 * DIMMER_RANGE));

        if (g.type == 'book') {
            let pos = cg.add(p, g.offset);
            if (isOnShelf(g.i, pos)) {
                roomState.pulled = g.i;
                roomState.pos = pos;
                broadcast();
            }
            else {
                openBook(g.i, pos);
                grab[hand] = { type: 'page', offset: g.offset, start: g.start, dragged: true };
            }
        }

        if (g.type == 'page') {
            roomState.pos = cg.add(p, g.offset);
            roomState.yaw = faceHead(roomState.pos);
            broadcast();
        }
    };

    inputEvents.onRelease = (hand, elapsed) => {
        let g = grab[hand], p = inputEvents.pos(hand);
        grab[hand] = null;
        if (!g || !p) return;

        let isClick = elapsed < .5 && cg.distance(p, g.start) < .03;

        if (g.type == 'book') {
            if (isClick)
                openBook(g.i);
            else {
                roomState.pulled = -1;
                broadcast();
            }
        }

        if (g.type == 'page') {
            if (isClick && !g.dragged) {
                roomState.page++;
                broadcast();
            }
            else if (isOnShelf(roomState.open, roomState.pos))
                closeBook();
        }
    };

    model.animate(() => {
        let synced = server.synchronize('roomState');
        if (synced && 'open' in synced)
            roomState = synced;
        if (roomState.open >= BOOKS.length)
            roomState.open = roomState.pulled = -1;
        if (roomState.open >= 0)
            loadArticle(roomState.open);

        let b = brightness();
        for (let { node, rgb } of tinted)
            node.color(rgb[0] * b, rgb[1] * b, rgb[2] * b);

        let lamp = roomState.lightOn ? .4 + .6 * roomState.dimmer : 0;
        bulb.color(.35 + .65 * lamp, .35 + .6 * lamp, .3 + .45 * lamp);
        glow.color(1, .9, .6).opacity(.25 * lamp);
        glow.identity().move(0, H - .36, 0).scale(lamp ? .14 : .001);

        rocker.identity().move(hw - .012, SWITCH_POS[1], SWITCH_POS[2])
            .turnZ(roomState.lightOn ? -.3 : .3).scale(.006, .03, .014);
        knob.identity().move(hw - .016, dimmerY(), DIMMER_POS[2]).scale(.008, .012, .022);
        dimmerLevel.identity()
            .move(hw - .0095, (DIMMER_POS[1] - DIMMER_RANGE + dimmerY()) / 2, DIMMER_POS[2])
            .scale(.0025, (dimmerY() - DIMMER_POS[1] + DIMMER_RANGE) / 2 + .0001, .0045)
            .color(1 * b, .75 * b, .3 * b);

        clockG2.update();
        calG2.update();
        updateSnowBoard();

        let hidden = [0, -100, 0];
        closedBooks.forEach((node, i) =>
            node.identity().move(i == roomState.open ? hidden :
                i == roomState.pulled ? roomState.pos : BOOKS[i].slot));

        page.identity().move(roomState.open >= 0 ? roomState.pos : hidden).turnY(roomState.yaw);
        if (roomState.open >= 0)
            pageG2.update();
    });
}
