const RESORTS = [
    {
        name: 'Blue Mountain', place: 'Palmerton, Pennsylvania, USA',
        lat: 40.8106, lon: -75.5199, elevation: 490
    },
    {
        name: 'Garmisch-Classic', place: 'Garmisch-Partenkirchen, Germany',
        lat: 47.4618, lon: 11.0626, elevation: 1650
    },
];

const REFRESH_SECONDS = 15 * 60;

let weatherText = code =>
    code == 0 ? 'CLEAR' :
        code <= 2 ? 'PARTLY CLOUDY' :
            code == 3 ? 'OVERCAST' :
                code <= 48 ? 'FOG' :
                    code <= 55 ? 'DRIZZLE' :
                        code <= 57 ? 'FREEZING DRZL' :
                            code <= 65 ? 'RAIN' :
                                code <= 67 ? 'FREEZING RAIN' :
                                    code == 71 ? 'LIGHT SNOW' :
                                        code == 73 ? 'SNOW' :
                                            code == 75 ? 'HEAVY SNOW' :
                                                code == 77 ? 'SNOW GRAINS' :
                                                    code <= 82 ? 'RAIN SHOWERS' :
                                                        code <= 86 ? 'SNOW SHOWERS' :
                                                            'THUNDERSTORM';

let cm = value => Math.round(value) + ' CM';

let fetchConditions = async resort => {
    let url = 'https://api.open-meteo.com/v1/forecast'
        + '?latitude=' + resort.lat + '&longitude=' + resort.lon + '&elevation=' + resort.elevation
        + '&current=temperature_2m,weather_code,wind_speed_10m'
        + '&hourly=snowfall,snow_depth'
        + '&past_days=3&forecast_days=4&timezone=auto';
    let data = await (await fetch(url)).json();
    let h = data.hourly;

    let now = h.time.indexOf(data.current.time.substring(0, 13) + ':00');
    if (now < 0) now = h.time.length - 4 * 24;
    let sum = (a, b) => h.snowfall.slice(Math.max(0, a), b).reduce((s, x) => s + (x || 0), 0);

    let c = data.current, tempC = c.temperature_2m;
    return {
        utcOffset: data.utc_offset_seconds,
        NOW: weatherText(c.weather_code),
        TEMP: Math.round(tempC) + '°C',
        'NEW 24H': cm(sum(now - 23, now + 1)),
        'NEW 72H': cm(sum(now - 71, now + 1)),
        DEPTH: cm(100 * (h.snow_depth[now] || 0)),
        'NEXT 72H': cm(sum(now + 1, now + 73)),
        WIND: Math.round(c.wind_speed_10m) + ' KM/H',
    };
};

const ROWS = ['NOW', 'TEMP', 'NEW 24H', 'NEW 72H', 'DEPTH', 'NEXT 72H', 'WIND', 'LOCAL TIME'];

export let addSnowBoard = (model, { G2, txtr, tint, pos, yaw, width }) => {
    const CW = 1280, CH = 640;
    let w = width / 2, h = w * CH / CW;

    let board = model.add().move(pos).turnY(yaw);
    tint(board.add('cube').move(0, 0, -.012).scale(w + .03, h + .03, .01), [.12, .12, .13]);
    let g2 = new G2(false, CW, CH);
    model.txtrSrc(txtr, g2.getCanvas());
    tint(board.add('square').scale(w, h, 1).txtr(txtr), [1, 1, 1]);

    let reports = RESORTS.map(() => null), errors = RESORTS.map(() => false), lastFetch = -1e9;
    let updatedAt = '';

    let refresh = () => {
        lastFetch = Date.now() / 1000;
        RESORTS.forEach((resort, i) =>
            fetchConditions(resort)
                .then(r => {
                    reports[i] = r; errors[i] = false;
                    let d = new Date(); updatedAt = d.toTimeString().substring(0, 5);
                })
                .catch(() => errors[i] = true));
    };

    let localTime = offset => {
        let d = new Date(Date.now() + offset * 1000);
        let pad = n => (n < 10 ? '0' : '') + n;
        return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
    };

    const TILE_W = 24, TILE_H = 36, AMBER = '#ffc845';

    let drawTiles = (ctx, chars, x, y) => {
        ctx.font = 'bold 26px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        chars.forEach((ch, k) => {
            let tx = x + k * (TILE_W + 3);
            ctx.fillStyle = '#1c1c1e';
            ctx.fillRect(tx, y, TILE_W, TILE_H);
            ctx.fillStyle = AMBER;
            ctx.fillText(ch, tx + TILE_W / 2, y + TILE_H / 2 + 1);
        });
    };

    g2.render = function () {
        let ctx = this.getContext();
        ctx.save();
        ctx.fillStyle = '#0b0b0c';
        ctx.fillRect(0, 0, CW, CH);
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        ctx.fillStyle = AMBER;
        ctx.font = 'bold 44px Helvetica';
        ctx.fillText('❄  SNOW REPORT', 40, 66);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#888';
        ctx.font = '22px Helvetica';
        ctx.fillText(updatedAt ? 'updated ' + updatedAt : 'loading ...', CW - 40, 62);
        ctx.fillStyle = '#333';
        ctx.fillRect(40, 88, CW - 80, 2);

        RESORTS.forEach((resort, i) => {
            let x = 40 + i * (CW / 2), r = reports[i];
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 34px Helvetica';
            ctx.fillText(resort.name.toUpperCase(), x, 140);
            ctx.fillStyle = '#888';
            ctx.font = '20px Helvetica';
            ctx.fillText(resort.place, x, 168);

            ROWS.forEach((row, k) => {
                let y = 192 + k * 46;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#9a9a9a';
                ctx.font = 'bold 18px Helvetica';
                ctx.fillText(row, x, y + TILE_H / 2);
                let value = errors[i] && !r ? 'NO DATA'
                    : !r ? '...'
                        : row == 'LOCAL TIME' ? localTime(r.utcOffset)
                            : r[row];
                drawTiles(ctx, value.split(''), x + 140, y);
                ctx.textBaseline = 'alphabetic';
            });
        });
    };

    return () => {
        if (Date.now() / 1000 - lastFetch > REFRESH_SECONDS)
            refresh();
        g2.update();
    };
};
