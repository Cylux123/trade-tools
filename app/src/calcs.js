/* Trade Tools calculators for builders and carpenters.
   Pure functions: inputs in, numbers out, so they can be tested without a screen.
   Lengths are in mm, areas in m², volumes in m³. Every result is an estimate: check on site. */
(function (root) {
  const up = x => Math.ceil(x - 1e-9);                       // round up, ignoring float noise
  const n1 = x => String(+(+x).toFixed(1));
  const n2 = x => String(+(+x).toFixed(2));
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const pos = (v, name) => (!(+v > 0) ? `Enter ${name}.` : '');
  const chips = (id, label, opts, def) => ({id, label, chips: opts, def});
  const num = (id, label, unit, def, extra) => Object.assign({id, label, unit, def}, extra || {});
  const M = m => n2(m / 1000) + ' m';                         // mm to a neat metres string
  const STOCK = [[2400, '2.4 m'], [3000, '3.0 m'], [3600, '3.6 m'], [4200, '4.2 m'], [4800, '4.8 m']];

  const list = [
    /* ---------------------------------------------------------------- stairs */
    {id: 'stairs', icon: 'timber', name: 'Stairs', blurb: 'Rise, going, pitch and a check against the building regulations',
      inputs: [
        num('H', 'Floor to floor height', 'mm', 2600, {hint: 'Top of the lower floor to top of the upper floor, finished floors included.'}),
        num('G', 'Going (tread depth)', 'mm', 250, {hint: 'The flat part you step on, nosing to nosing.'}),
        num('N', 'Number of risers', '', 0, {hint: 'Leave at 0 and it picks the best fit.'})
      ],
      run(v) {
        const H = +v.H, G = +v.G;
        const bad = pos(H, 'the floor to floor height') || pos(G, 'the going');
        if (bad) return {warn: bad};
        let n = Math.round(+v.N) > 0 ? Math.round(+v.N) : Math.max(up(H / 220), Math.round(H / 190));
        const R = H / n, treads = Math.max(n - 1, 0), run = treads * G;
        const pitch = deg(Math.atan(R / G)), two = 2 * R + G, stringer = Math.sqrt(H * H + run * run);
        return {
          head: [[n + ' risers', 'at ' + n1(R) + ' mm each'], [n1(pitch) + '°', 'pitch']],
          rows: [['Number of risers', String(n)], ['Rise of each step', n1(R) + ' mm'], ['Going of each step', n1(G) + ' mm'], ['Number of treads', String(treads)],
            ['Total length along the floor', n1(run) + ' mm (' + M(run) + ')'], ['Pitch', n1(pitch) + '°'], ['Twice the rise plus the going', n1(two) + ' mm'], ['Length of each string, along the slope', n1(stringer) + ' mm']],
          checks: [
            [`Rise ${n1(R)} mm is no more than 220 mm`, R <= 220 + 1e-9], [`Going ${n1(G)} mm is at least 220 mm`, G >= 220 - 1e-9],
            [`Pitch ${n1(pitch)}° is no more than 42°`, pitch <= 42 + 1e-9], [`Twice the rise plus the going is ${n1(two)} mm, between 550 and 700 mm`, two >= 550 - 1e-9 && two <= 700 + 1e-9]
          ],
          buy: [],
          note: 'The checks are the limits for a private stair in a house in England (Approved Document K). Wales and Scotland have their own rules, and Scotland sets a slightly different going. Also check headroom (about 2 m), handrails and landings. Stair timber sizes are not worked out here.'
        };
      }},

    /* ---------------------------------------------------- skirting and architrave */
    {id: 'skirting', icon: 'skirt', name: 'Skirting and architrave', blurb: 'Lengths to buy for a room, with doors taken off',
      inputs: [
        num('L', 'Room length', 'mm', 4000), num('W', 'Room width', 'mm', 3500),
        num('doors', 'Number of doors', '', 1, {step: 1}), num('dw', 'Width of each door', 'mm', 800, {hint: 'No skirting runs across a door.'}),
        chips('arch', 'Architrave', [['2', 'Both sides'], ['1', 'One side'], ['0', 'None']], '2'),
        chips('stock', 'Skirting length', STOCK.slice(0, 3).map(([a, b]) => [String(a), b]), '2400'),
        num('waste', 'Extra for cuts and joints', '%', 10)
      ],
      run(v) {
        const L = +v.L, W = +v.W, doors = Math.max(0, Math.round(+v.doors || 0)), dw = Math.max(0, +v.dw || 0), waste = Math.max(0, +v.waste || 0), stock = +v.stock || 2400, sides = +v.arch || 0;
        const bad = pos(L, 'the room length') || pos(W, 'the room width');
        if (bad) return {warn: bad};
        const per = 2 * (L + W) - doors * dw;
        if (per <= 0) return {warn: 'The doors take up the whole room. Check the door numbers and widths.'};
        const need = per / 1000 * (1 + waste / 100), pieces = up(need / (stock / 1000));
        const archM = doors * sides * 5.2, archBuy = up(archM);
        const buy = [{name: 'Skirting board', qty: pieces, unit: '× ' + M(stock), key: 'skirt', per: stock / 1000}];
        if (archBuy) buy.push({name: 'Architrave', qty: archBuy, unit: 'm', key: 'arch', per: 1});
        buy.push({name: 'Grab adhesive', qty: Math.max(1, up(per / 1000 / 10)), unit: 'tubes', key: 'adhesive', per: 1}, {name: 'Decorators caulk', qty: Math.max(1, up((per / 1000 + archM) / 20)), unit: 'tubes', key: 'caulk', per: 1});
        return {
          head: [[pieces + ' × ' + M(stock), 'of skirting'], [n1(per / 1000) + ' m', 'to fit']],
          rows: [['Walls round the room', n1(2 * (L + W) / 1000) + ' m'], ['Less doors', n1(doors * dw / 1000) + ' m'], ['Skirting needed', n1(per / 1000) + ' m'], ['With ' + waste + '% extra', n1(need) + ' m'], ['Architrave', archBuy ? archBuy + ' m (5.2 m for each side of a door)' : 'none']],
          buy, note: 'A plain rectangular room. Add more if there is a chimney breast, alcove or bay. Check on site.'
        };
      }},

    /* ------------------------------------------------------------- boarding */
    {id: 'boarding', icon: 'board', name: 'Plasterboard', blurb: 'Sheets and screws for a wall or ceiling',
      inputs: [
        num('L', 'Length', 'mm', 4000), num('H', 'Height (or width of a ceiling)', 'mm', 2400),
        chips('sides', 'Boarded', [['1', 'One side'], ['2', 'Both sides']], '1'),
        num('open', 'Openings to leave out, each side', 'm²', 0, {hint: 'A standard door is about 1.5 m². A window is its width × height.'}),
        chips('sheet', 'Sheet size', [['pb2412', '2400 × 1200'], ['pb2409', '2400 × 900']], 'pb2412'),
        num('waste', 'Extra for cutting', '%', 10)
      ],
      run(v) {
        const L = +v.L, H = +v.H, sides = +v.sides === 2 ? 2 : 1, open = Math.max(0, +v.open || 0), waste = Math.max(0, +v.waste || 0);
        const bad = pos(L, 'the length') || pos(H, 'the height');
        if (bad) return {warn: bad};
        const one = L * H / 1e6 - open;
        if (one <= 0) return {warn: 'The openings are bigger than the wall. Check the numbers.'};
        const area = one * sides, sa = v.sheet === 'pb2409' ? 2.16 : 2.88, sheets = up(area * (1 + waste / 100) / sa);
        const screws = Math.round(area * 15 * (1 + waste / 100)), boxes = Math.max(1, up(screws / 1000));
        return {
          head: [[sheets + ' sheets', v.sheet === 'pb2409' ? '2400 × 900' : '2400 × 1200'], [n1(area) + ' m²', 'to board']],
          rows: [['Area to board', n2(area) + ' m²'], ['With ' + waste + '% extra', n2(area * (1 + waste / 100)) + ' m²'], ['One sheet covers', n2(sa) + ' m²'], ['Screws (about 15 per m²)', screws.toLocaleString('en-GB')]],
          buy: [{name: v.sheet === 'pb2409' ? 'Plasterboard 12.5 mm 2400 × 900' : 'Plasterboard 12.5 mm 2400 × 1200', qty: sheets, unit: 'sheets', key: v.sheet === 'pb2409' ? 'pb2409' : 'pb2412', per: 1},
            {name: 'Drywall screws, box of 1000', qty: boxes, unit: boxes === 1 ? 'box' : 'boxes', key: 'screws', per: 1}],
          note: 'Sheets are counted by area, so a tall room or lots of small cuts may need more. Check on site.'
        };
      }},

    /* --------------------------------------------------------------- decking */
    {id: 'decking', icon: 'floor', name: 'Decking', blurb: 'Boards, joists and screws for a deck',
      inputs: [
        num('L', 'Length (the way the boards run)', 'mm', 3600), num('W', 'Width (across the boards)', 'mm', 3000),
        chips('stock', 'Board length', STOCK.map(([a, b]) => [String(a), b]), '3600'),
        chips('joist', 'Joist timber', [['c16_75', '47 × 75'], ['c16_100', '47 × 100'], ['c16_125', '47 × 125']], 'c16_100'),
        chips('centres', 'Joist spacing', [['300', '300 mm'], ['400', '400 mm'], ['450', '450 mm']], '400'),
        num('gap', 'Gap between boards', 'mm', 5)
      ],
      run(v) {
        const L = +v.L, W = +v.W, stock = +v.stock || 3600, c = +v.centres || 400, gap = Math.max(0, +v.gap || 0), BW = 125;
        const bad = pos(L, 'the deck length') || pos(W, 'the deck width');
        if (bad) return {warn: bad};
        const rows = up((W + gap) / (BW + gap));
        let lengths, notes = '';
        if (L <= stock) lengths = up(rows / Math.floor(stock / L)); else lengths = up(rows * L / stock);
        const waste = Math.max(0, 1 - rows * L / (lengths * stock));
        const joists = Math.floor(L / c) + 1, jm = joists * W / 1000, crossings = rows * joists, screws = crossings * 2, boxes = Math.max(1, up(screws * 1.05 / 200));
        if (L > stock) notes = ' Boards are longer than the length chosen, so they will need joints: put them over a joist.';
        const jk = v.joist || 'c16_100', jname = {c16_75: 'C16 47 × 75', c16_100: 'C16 47 × 100', c16_125: 'C16 47 × 125'}[jk] || 'C16 47 × 100';
        return {
          head: [[lengths + ' boards', M(stock) + ' lengths'], [n1(jm) + ' m', 'of joist']],
          rows: [['Rows of boards', String(rows)], ['Board lengths to buy', lengths + ' × ' + M(stock)], ['Offcut waste', Math.round(waste * 100) + '%'], ['Joists (' + c + ' mm apart)', joists + ' × ' + M(W)], ['Deck screws (2 per board per joist)', screws.toLocaleString('en-GB')]],
          buy: [{name: 'Decking board 32 × 125', qty: lengths, unit: '× ' + M(stock), key: 'deck32', per: stock / 1000}, {name: 'Joists ' + jname, qty: up(jm), unit: 'm', key: jk, per: 1},
            {name: 'Decking screws, box of 200', qty: boxes, unit: boxes === 1 ? 'box' : 'boxes', key: 'dscrew', per: 1}],
          note: 'Joist size depends on the span and the load, so choose it from the span tables or ask the decking maker. Check the board maker\'s maximum joist spacing. Posts, footings and edge joists are not included.' + notes
        };
      }},

    /* ----------------------------------------------------- concrete and screed */
    {id: 'concrete', icon: 'bucket', name: 'Concrete and screed', blurb: 'Volume to order, bags of mix and sub-base',
      inputs: [
        num('L', 'Length', 'mm', 3000), num('W', 'Width', 'mm', 2000), num('T', 'Thickness', 'mm', 100),
        num('extra', 'Extra for uneven ground', '%', 10), num('sub', 'Sub-base thickness (0 for none)', 'mm', 100)
      ],
      run(v) {
        const L = +v.L, W = +v.W, T = +v.T, extra = Math.max(0, +v.extra || 0), sub = Math.max(0, +v.sub || 0);
        const bad = pos(L, 'the length') || pos(W, 'the width') || pos(T, 'the thickness');
        if (bad) return {warn: bad};
        const area = L * W / 1e6, vol = area * T / 1000, order = vol * (1 + extra / 100), bags = up(order * 2400 / 25), sv = area * sub / 1000;
        return {
          head: [[n2(order) + ' m³', 'to order'], [n1(area) + ' m²', 'area']],
          rows: [['Area', n2(area) + ' m²'], ['Volume', n2(vol) + ' m³'], ['With ' + extra + '% extra', n2(order) + ' m³'], ['If using 25 kg bags of mix (about 2,400 kg per m³)', bags.toLocaleString('en-GB') + ' bags']].concat(sub ? [['Sub-base, ' + sub + ' mm deep', n2(sv) + ' m³ (compacted)']] : []),
          buy: [{name: 'Concrete or screed', qty: +n2(order), unit: 'm³', per: 1}].concat(sub ? [{name: 'Sub-base (hardcore)', qty: +n2(sv), unit: 'm³', per: 1}] : []),
          note: 'Ready-mixed is sold by the m³ and usually has a minimum load, so ask the supplier. The bag count is a rough guide from the weight of the mix. Screed and concrete mixes vary, so check the bag or the supplier.'
        };
      }},

    /* ----------------------------------------------------------- bricks and blocks */
    {id: 'bricks', icon: 'wall', name: 'Bricks and blocks', blurb: 'How many for a wall, with openings taken off',
      inputs: [
        num('L', 'Wall length', 'mm', 5000), num('H', 'Wall height', 'mm', 2400),
        num('open', 'Openings to leave out', 'm²', 0, {hint: 'A standard door is about 1.5 m². A window is its width × height.'}),
        chips('type', 'Unit', [['brick', 'Bricks (215 × 65)'], ['block', 'Blocks (440 × 215)']], 'brick'),
        num('waste', 'Extra for breakage and cuts', '%', 5)
      ],
      run(v) {
        const L = +v.L, H = +v.H, open = Math.max(0, +v.open || 0), waste = Math.max(0, +v.waste || 0), blk = v.type === 'block';
        const bad = pos(L, 'the wall length') || pos(H, 'the wall height');
        if (bad) return {warn: bad};
        const area = L * H / 1e6 - open;
        if (area <= 0) return {warn: 'The openings are bigger than the wall. Check the numbers.'};
        const perM2 = blk ? 1 / (0.45 * 0.225) : 1 / (0.225 * 0.075), count = up(area * perM2 * (1 + waste / 100));
        return {
          head: [[count.toLocaleString('en-GB'), blk ? 'blocks' : 'bricks'], [n1(area) + ' m²', 'of wall']],
          rows: [['Wall area', n2(area) + ' m²'], ['Per m², with 10 mm joints', n1(perM2)], ['With ' + waste + '% extra', count.toLocaleString('en-GB')]],
          buy: [{name: blk ? 'Blocks 440 × 215' : 'Bricks 215 × 65', qty: count, unit: 'each', per: 1}],
          note: 'One skin of ' + (blk ? 'blocks laid flat-faced' : 'bricks laid as stretchers') + ' with 10 mm joints. A solid brick wall one brick thick needs about twice as many. Mortar is not included. Check on site.'
        };
      }},

    /* ------------------------------------------------------------ roof and rafters */
    {id: 'roof', icon: 'loft', name: 'Roof and rafters', blurb: 'Rafter length, ridge height and how many',
      inputs: [
        num('span', 'Width between the wall plates', 'mm', 6000), num('pitch', 'Pitch', '°', 35), num('ov', 'Overhang (level)', 'mm', 300),
        num('L', 'Length of the roof', 'mm', 8000),
        chips('centres', 'Rafter spacing', [['400', '400 mm'], ['600', '600 mm']], '600'),
        chips('stock', 'Timber length', [[3600, '3.6 m'], [4200, '4.2 m'], [4800, '4.8 m'], [5400, '5.4 m']].map(([a, b]) => [String(a), b]), '4200')
      ],
      run(v) {
        const span = +v.span, p = +v.pitch, ov = Math.max(0, +v.ov || 0), L = +v.L, c = +v.centres || 600, stock = +v.stock || 4200;
        const bad = pos(span, 'the width between the wall plates') || pos(L, 'the length of the roof') || pos(p, 'the pitch');
        if (bad) return {warn: bad};
        if (p >= 80) return {warn: 'The pitch must be less than 80°.'};
        const run = span / 2, cos = Math.cos(rad(p)), toPlate = run / cos, over = ov / cos, total = toPlate + over, ridge = run * Math.tan(rad(p));
        const pairs = Math.floor(L / c) + 1, rafters = pairs * 2, area = 2 * total * L / 1e6;
        const checks = [[`Each rafter is ${M(total)}, which fits the ${M(stock)} timber chosen`, total <= stock]];
        return {
          head: [[M(total), 'each rafter'], [rafters + ' rafters', pairs + ' pairs']],
          rows: [['Rafter along the slope, to the wall plate', n1(toPlate) + ' mm'], ['Overhang along the slope', n1(over) + ' mm'], ['Total length of each rafter', n1(total) + ' mm (' + M(total) + ')'], ['Ridge height above the wall plates', n1(ridge) + ' mm'], ['Pairs of rafters at ' + c + ' mm', String(pairs)], ['Roof surface (both sides)', n1(area) + ' m²']],
          checks, buy: total <= stock ? [{name: 'Rafters (size to be confirmed)', qty: rafters, unit: '× ' + M(stock), per: 1}] : [],
          note: 'Length is measured along the top edge of the rafter, ignoring the ridge board and any bird\'s mouth cut. The size and spacing of rafters depend on the span, the load and the timber grade, so use span tables or get the roof designed. This only works out lengths and numbers.'
        };
      }},

    /* ================================================================ tiling */
    {id: 'tiles', trade: 'Tiling', icon: 'floor', name: 'Wall and floor tiles', blurb: 'Tiles, adhesive and grout for a wall or floor',
      inputs: [
        num('L', 'Length', 'mm', 3000), num('W', 'Width or height', 'mm', 2400),
        num('open', 'Areas to leave out (bath, door)', 'm²', 0),
        chips('size', 'Tile size', [['300x300', '300 × 300'], ['600x300', '600 × 300'], ['600x600', '600 × 600'], ['450x450', '450 × 450'], ['200x100', '200 × 100']], '300x300'),
        num('gap', 'Grout joint', 'mm', 3), num('thick', 'Tile thickness', 'mm', 9), num('waste', 'Extra for cuts and breakage', '%', 10),
        num('cov', 'Adhesive used', 'kg per m²', 4, {hint: 'Check the bag. It depends on the tile size and the notch of the trowel.'})
      ],
      run(v) {
        const L = +v.L, W = +v.W, open = Math.max(0, +v.open || 0), g = Math.max(0, +v.gap || 0), T = Math.max(0, +v.thick || 0), waste = Math.max(0, +v.waste || 0), cov = Math.max(0, +v.cov || 0);
        const bad = pos(L, 'the length') || pos(W, 'the width or height');
        if (bad) return {warn: bad};
        const [tw, th] = String(v.size || '300x300').split('x').map(Number), area = L * W / 1e6 - open;
        if (area <= 0) return {warn: 'The areas to leave out are bigger than the surface. Check the numbers.'};
        const per = 1e6 / ((tw + g) * (th + g)), tiles = up(area * per * (1 + waste / 100)), cover = area * (1 + waste / 100);
        const adhKg = area * cov, bags = Math.max(1, up(adhKg / 20)), groutKg = area * ((tw + th) * g * T / (tw * th)) * 1.6, groutBags = Math.max(1, up(groutKg / 5));
        return {
          head: [[tiles.toLocaleString('en-GB') + ' tiles', n1(cover) + ' m² with extra'], [bags + ' bags', 'of adhesive']],
          rows: [['Area to tile', n2(area) + ' m²'], ['Tiles per m², with joints', n1(per)], ['Tiles with ' + waste + '% extra', tiles.toLocaleString('en-GB')], ['Adhesive', n1(adhKg) + ' kg (20 kg bags)'], ['Grout (assuming 1.6 kg per litre)', n2(groutKg) + ' kg (5 kg bags)']],
          buy: [{name: 'Tiles', qty: +n2(cover), unit: 'm²', key: 'tile', per: 1}, {name: 'Tile adhesive, 20 kg bag', qty: bags, unit: bags === 1 ? 'bag' : 'bags', key: 'tadh', per: 1}, {name: 'Tile grout, 5 kg', qty: groutBags, unit: groutBags === 1 ? 'bag' : 'bags', key: 'tgrout', per: 1}],
          note: 'Tiles are usually sold by the box and by the m², so check what is in a box. Allow more for patterned tiles, diagonal laying or a lot of small cuts. Adhesive and grout use varies by product: check the bag or tub.'
        };
      }},

    /* ============================================================== decorating */
    {id: 'paint', trade: 'Decorating', icon: 'bucket', name: 'Paint', blurb: 'Litres of emulsion for walls and ceiling',
      inputs: [
        num('L', 'Room length', 'mm', 4000), num('W', 'Room width', 'mm', 3500), num('H', 'Ceiling height', 'mm', 2400),
        num('open', 'Doors and windows to leave out', 'm²', 3, {hint: 'A door is about 1.5 m². A window is its width × height.'}),
        chips('ceil', 'Paint the ceiling too', [['1', 'Yes'], ['0', 'No']], '0'),
        chips('coats', 'Coats', [['1', '1'], ['2', '2'], ['3', '3']], '2'),
        num('cov', 'One litre covers', 'm²', 12, {hint: 'Check the tin. Bare plaster and dark colours cover less.'})
      ],
      run(v) {
        const L = +v.L, W = +v.W, H = +v.H, open = Math.max(0, +v.open || 0), coats = Math.max(1, Math.round(+v.coats || 2)), cov = +v.cov, ceil = v.ceil === '1';
        const bad = pos(L, 'the room length') || pos(W, 'the room width') || pos(H, 'the ceiling height') || pos(cov, 'how much one litre covers');
        if (bad) return {warn: bad};
        const walls = 2 * (L + W) * H / 1e6 - open;
        if (walls <= 0) return {warn: 'The doors and windows are bigger than the walls. Check the numbers.'};
        const ca = ceil ? L * W / 1e6 : 0, area = walls + ca, litres = area * coats / cov, tubs = Math.max(1, up(litres / 10));
        return {
          head: [[n1(litres) + ' litres', coats + (coats === 1 ? ' coat' : ' coats')], [n1(area) + ' m²', 'to paint']],
          rows: [['Walls', n2(walls) + ' m²'], ['Ceiling', ca ? n2(ca) + ' m²' : 'not included'], ['Total area', n2(area) + ' m²'], [coats + ' coats at ' + n1(cov) + ' m² per litre', n1(litres) + ' litres']],
          buy: [{name: 'Emulsion paint, 10 litre', qty: tubs, unit: tubs === 1 ? 'tub' : 'tubs', key: 'emul', per: 1}],
          note: 'Woodwork, skirting and doors are not included. Use a smaller tin if you only need a few litres. Check the coverage on the tin.'
        };
      }},

    {id: 'wallpaper', trade: 'Decorating', icon: 'wall', name: 'Wallpaper', blurb: 'Rolls needed, allowing for pattern repeat',
      inputs: [
        num('run', 'Total width of walls to paper', 'mm', 10000, {hint: 'Add up the walls you will cover.'}), num('H', 'Wall height', 'mm', 2400),
        num('rw', 'Roll width', 'mm', 530), num('rl', 'Roll length', 'mm', 10050, {hint: 'A standard UK roll is 10.05 m long and 530 mm wide. Check the label.'}),
        num('rep', 'Pattern repeat (0 for plain)', 'mm', 0), num('trim', 'Trim top and bottom', 'mm', 100)
      ],
      run(v) {
        const run = +v.run, H = +v.H, rw = +v.rw, rl = +v.rl, rep = Math.max(0, +v.rep || 0), trim = Math.max(0, +v.trim || 0);
        const bad = pos(run, 'the width of the walls') || pos(H, 'the wall height') || pos(rw, 'the roll width') || pos(rl, 'the roll length');
        if (bad) return {warn: bad};
        const drops = up(run / rw);
        let drop = H + trim; if (rep > 0) drop = up(drop / rep) * rep;
        if (drop > rl) return {warn: 'One drop is longer than a roll. Check the height and the roll length.'};
        const per = Math.floor(rl / drop), rolls = up(drops / per);
        return {
          head: [[rolls + (rolls === 1 ? ' roll' : ' rolls'), 'to buy'], [drops + ' drops', per + ' per roll']],
          rows: [['Drops across the walls', String(drops)], ['Length of each drop', n1(drop) + ' mm'], ['Drops from one roll', String(per)], ['Rolls', String(rolls)]],
          buy: [{name: 'Wallpaper, ' + rw + ' mm wide', qty: rolls, unit: rolls === 1 ? 'roll' : 'rolls', per: 1}],
          note: 'Doors and windows are not taken off, which leaves a little spare. Buy all rolls in one go from the same batch number. Check on site.'
        };
      }},

    /* ============================================================== plastering */
    {id: 'skim', trade: 'Plastering', icon: 'board', name: 'Skim and beads', blurb: 'Bags of finish plaster and corner beads',
      inputs: [
        num('L', 'Length of walls', 'mm', 10000), num('H', 'Height', 'mm', 2400), num('ceil', 'Ceiling area', 'm²', 0),
        num('open', 'Doors and windows to leave out', 'm²', 3),
        num('cov', 'One 25 kg bag covers', 'm²', 12, {hint: 'Check the bag. It depends on how thick you skim.'}),
        num('corners', 'External corners', '', 0), num('cornerh', 'Height of each corner', 'mm', 2400)
      ],
      run(v) {
        const L = +v.L, H = +v.H, ceil = Math.max(0, +v.ceil || 0), open = Math.max(0, +v.open || 0), cov = +v.cov, corners = Math.max(0, Math.round(+v.corners || 0)), ch = +v.cornerh || 0;
        const bad = pos(L, 'the length of the walls') || pos(H, 'the height') || pos(cov, 'what one bag covers');
        if (bad) return {warn: bad};
        const walls = L * H / 1e6 - open;
        if (walls <= 0) return {warn: 'The doors and windows are bigger than the walls. Check the numbers.'};
        const area = walls + ceil, bags = up(area / cov), beadM = corners * ch / 1000, beads = up(beadM / 3);
        const buy = [{name: 'Multi-finish plaster 25 kg', qty: bags, unit: bags === 1 ? 'bag' : 'bags', key: 'plaster', per: 1}];
        if (beads) buy.push({name: 'Corner bead, 3 m', qty: beads, unit: beads === 1 ? 'length' : 'lengths', key: 'bead', per: 1});
        return {
          head: [[bags + (bags === 1 ? ' bag' : ' bags'), 'of finish plaster'], [n1(area) + ' m²', 'to skim']],
          rows: [['Walls', n2(walls) + ' m²'], ['Ceiling', n2(ceil) + ' m²'], ['Total to skim', n2(area) + ' m²'], ['Bags at ' + n1(cov) + ' m² each', String(bags)], ['Corner bead', beads ? beads + ' × 3 m (' + n1(beadM) + ' m of corner)' : 'none']],
          buy, note: 'Boards that are not primed or that soak up a lot will use more plaster. Bonding or backing coats are not included. Check the bag.'
        };
      }},

    /* ============================================================== landscaping */
    {id: 'paving', trade: 'Landscaping', icon: 'floor', name: 'Paving', blurb: 'Slabs, bedding and sub-base for a patio or path',
      inputs: [
        num('L', 'Length', 'mm', 4000), num('W', 'Width', 'mm', 3000),
        chips('size', 'Slab size', [['600x600', '600 × 600'], ['450x450', '450 × 450'], ['600x300', '600 × 300'], ['300x300', '300 × 300']], '600x600'),
        num('gap', 'Joint', 'mm', 10), num('waste', 'Extra for cuts', '%', 10),
        num('bed', 'Bedding layer depth', 'mm', 40), num('sub', 'Sub-base depth', 'mm', 100)
      ],
      run(v) {
        const L = +v.L, W = +v.W, g = Math.max(0, +v.gap || 0), waste = Math.max(0, +v.waste || 0), bed = Math.max(0, +v.bed || 0), sub = Math.max(0, +v.sub || 0);
        const bad = pos(L, 'the length') || pos(W, 'the width');
        if (bad) return {warn: bad};
        const [sw, sh] = String(v.size || '600x600').split('x').map(Number), area = L * W / 1e6, per = 1e6 / ((sw + g) * (sh + g)), slabs = up(area * per * (1 + waste / 100));
        const bv = area * bed / 1000, sv = area * sub / 1000;
        return {
          head: [[slabs.toLocaleString('en-GB') + ' slabs', sw + ' × ' + sh], [n1(area) + ' m²', 'to pave']],
          rows: [['Area', n2(area) + ' m²'], ['Slabs per m², with joints', n1(per)], ['Slabs with ' + waste + '% extra', slabs.toLocaleString('en-GB')], ['Bedding, ' + bed + ' mm deep', n2(bv) + ' m³'], ['Sub-base, ' + sub + ' mm deep', n2(sv) + ' m³ (compacted)']],
          buy: [{name: 'Paving slab ' + sw + ' × ' + sh, qty: slabs, unit: 'each', key: sw === 600 && sh === 600 ? 'slab' : undefined, per: 1}, {name: 'Bedding (sharp sand and cement)', qty: +n2(bv), unit: 'm³', per: 1}, {name: 'Sub-base (hardcore)', qty: +n2(sv), unit: 'm³', per: 1}],
          note: 'Allow for a fall so the water runs away from the house, and for edging. Slabs are usually sold by the pack. Check the depths with your supplier.'
        };
      }},

    {id: 'fencing', trade: 'Landscaping', icon: 'wall', name: 'Fencing', blurb: 'Panels, posts and gravel boards for a straight run',
      inputs: [
        num('L', 'Length of fence', 'mm', 9000),
        chips('pw', 'Panel width', [['1830', '1.83 m (6 ft)'], ['1520', '1.52 m (5 ft)']], '1830'),
        chips('ph', 'Panel height', [['900', '0.9 m'], ['1200', '1.2 m'], ['1500', '1.5 m'], ['1800', '1.8 m']], '1800'),
        num('post', 'Post width', 'mm', 100), num('ground', 'Post buried', 'mm', 600)
      ],
      run(v) {
        const L = +v.L, pw = +v.pw || 1830, ph = +v.ph || 1800, post = Math.max(0, +v.post || 0), ground = Math.max(0, +v.ground || 0);
        const bad = pos(L, 'the length of the fence');
        if (bad) return {warn: bad};
        const panels = Math.max(1, up((L - post) / (pw + post))), posts = panels + 1, plen = ph + ground, plenM = plen / 1000;
        return {
          head: [[panels + (panels === 1 ? ' panel' : ' panels'), n2(pw / 1000) + ' m wide'], [posts + ' posts', n2(plenM) + ' m long']],
          rows: [['Panels', String(panels)], ['Posts (one more than panels)', String(posts)], ['Length of each post', n2(plenM) + ' m (panel height plus buried)'], ['Gravel boards', String(panels)], ['Fence length covered', n1((panels * (pw + post) + post) / 1000) + ' m']],
          buy: [{name: 'Fence panel', qty: panels, unit: 'each', key: 'fpanel', per: 1}, {name: 'Fence post', qty: posts, unit: '× ' + n2(plenM) + ' m', key: 'fpost', per: plenM}, {name: 'Gravel board 1.83 m', qty: panels, unit: 'each', key: 'gravelb', per: 1}],
          note: 'A single straight run. Add posts for corners and gates, and check the post size for the height. Concrete and fixings are not included.'
        };
      }}
  ];

  const SUBS = {"stairs": "Stairs and roofs", "roof": "Stairs and roofs", "skirting": "Finishing and boarding", "boarding": "Finishing and boarding", "decking": "Outdoor and masonry", "concrete": "Outdoor and masonry", "bricks": "Outdoor and masonry", "tiles": "Floors and walls", "paint": "Walls and ceilings", "wallpaper": "Walls and ceilings", "skim": "Walls and ceilings", "paving": "Garden", "fencing": "Garden"};
  list.forEach(c => { if (!c.trade) c.trade = 'Building and carpentry'; c.sub = SUBS[c.id] || ''; });
  const api = {list, trades: () => [...new Set(list.map(c => c.trade))], byId: id => list.find(c => c.id === id) || null, defaults: c => Object.fromEntries(c.inputs.map(i => [i.id, i.def]))};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TTCALCS = api;
})(typeof window !== 'undefined' ? window : globalThis);
