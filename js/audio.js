/* Click-to-play input speech for the result figures.
 *
 * Every figure wrapped in <div class="audio-figure" data-audio-set="..."> gets one button per row,
 * covering that row's input-speech cell. The button shows a speaker icon in the middle of the cell
 * with a playing bar below it. Clicking the cell plays the row's clip; clicking again, or clicking
 * another row, stops it. Clicking the bar jumps to that point of the clip.
 * Positions are given in the figure's own pixel grid and converted to percentages, so everything
 * follows the image at any width.
 */
(function () {
    "use strict";

    function rows(top, pitch, height, n) {
        var r = [];
        for (var i = 0; i < n; i++) r.push([top + pitch * i, height]);
        return r;
    }

    function files(set, exts) {
        return exts.map(function (e, i) { return "assets/audio/" + set + "/row" + (i + 1) + "." + e; });
    }

    function repeat(ext, n) {
        var a = [];
        for (var i = 0; i < n; i++) a.push(ext);
        return a;
    }

    // w, h: figure size in pixels; x0, x1: input-cell column; rows: [top, height] per row.
    var FIGURES = {
        laion: { w: 2422, h: 1396, x0: 0, x1: 322, rows: rows(86, 262, 256, 5),
                 files: files("laion", repeat("mp3", 5)) },
        spokencoco: { w: 2422, h: 1396, x0: 0, x1: 322, rows: rows(86, 262, 256, 5),
                      files: files("spokencoco", repeat("mp3", 5)) },
        fleurs: { w: 2422, h: 1657, x0: 0, x1: 322, rows: rows(86, 262, 256, 6),
                  files: files("fleurs", repeat("mp3", 6)) },
        commonvoice: { w: 2422, h: 1657, x0: 0, x1: 322, rows: rows(86, 262, 256, 6),
                       files: files("commonvoice", repeat("mp3", 6)) },
        librispeech: { w: 2422, h: 1396, x0: 0, x1: 322, rows: rows(86, 262, 256, 5),
                       files: files("librispeech", repeat("mp3", 5)) },
        accents: { w: 1984, h: 1914, x0: 0, x1: 160, rows: rows(94, 260, 256, 7),
                   files: files("accents", repeat("wav", 7)),
                   labels: ["US", "British", "Indian", "German", "French", "Chinese", "Japanese"],
                   iconDy: 16 },   // row label sits at the top of the cell: icon a little below centre
        prosody: { w: 2506, h: 1395, x0: 0, x1: 160, rows: rows(94, 260, 256, 5),
                   files: files("prosody", repeat("wav", 5)),
                   labels: ["Neutral", "Happy", "Angry", "Sad", "Whispered"], iconDy: 16 },
        paralinguistic: { w: 2027, h: 1397, x0: 0, x1: 200,
                          rows: [[101, 256], [361, 256], [621, 256], [881, 252], [1136, 256]],
                          files: files("paralinguistic", ["wav", "mp3", "wav", "wav", "mp3"]) }
    };

    var ICON = 0.0355;      // icon height as a fraction of the figure width (same on-screen size in every figure)
    var ICON_AR = 47 / 43;  // speaker.svg width / height
    var INSET = 6;          // keep the highlight a few pixels inside each cell
    var current = null;     // { audio, button }

    function pct(v, total) { return (100 * v / total) + "%"; }

    function setProgress(button, f) {
        button._fill.style.width = (100 * Math.max(0, Math.min(1, f || 0))) + "%";
    }

    function tick() {
        if (!current) return;
        var a = current.audio;
        if (a.duration) setProgress(current.button, a.currentTime / a.duration);
        requestAnimationFrame(tick);
    }

    function stop() {
        if (!current) return;
        current.audio.pause();
        current.audio.currentTime = 0;
        current.button.classList.remove("playing");
        current.button.setAttribute("aria-pressed", "false");
        setProgress(current.button, 0);
        current = null;
    }

    function audioOf(button) {
        if (!button._audio) {
            var a = button._audio = new Audio(button.getAttribute("data-src"));
            a.addEventListener("ended", function () { if (current && current.audio === a) stop(); });
        }
        return button._audio;
    }

    function start(button) {
        stop();
        var audio = audioOf(button);
        current = { audio: audio, button: button };
        button.classList.add("playing");
        button.setAttribute("aria-pressed", "true");
        audio.play().then(tick).catch(function () { stop(); });
    }

    function toggle(button) {
        if (current && current.button === button) stop();
        else start(button);
    }

    function seek(button, f) {
        if (!current || current.button !== button) start(button);
        var a = audioOf(button);
        var go = function () { a.currentTime = f * a.duration; setProgress(button, f); };
        if (a.duration) go(); else a.addEventListener("loadedmetadata", go, { once: true });
    }

    function hotspot(fig, cfg, r, src, label) {
        var bx = cfg.x0 + INSET, by = r[0] + INSET;
        var bw = cfg.x1 - cfg.x0 - 2 * INSET, bh = r[1] - 2 * INSET;

        var b = document.createElement("button");
        b.type = "button";
        b.className = "audio-hotspot";
        b.setAttribute("data-src", src);
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-label", "Play input speech" + (label ? ": " + label : ""));
        b.title = "Play input speech";
        b.style.left = pct(bx, cfg.w);
        b.style.top = pct(by, cfg.h);
        b.style.width = pct(bw, cfg.w);
        b.style.height = pct(bh, cfg.h);

        // Speaker icon, centred in the cell.
        var ih = ICON * cfg.w, iw = ih * ICON_AR;
        var cy = r[0] + r[1] / 2 + (cfg.iconDy || 0);
        var icon = document.createElement("img");
        icon.src = "assets/images/speaker.svg";
        icon.alt = "";
        icon.className = "audio-speaker";
        icon.style.left = "50%";
        icon.style.top = pct(cy - by, bh);
        icon.style.width = pct(iw, bw);
        b.appendChild(icon);

        // Playing bar below the icon.
        var barW = Math.min(bw - 2 * 14, 2.4 * iw), barH = 0.09 * ih;
        var bar = document.createElement("span");
        bar.className = "audio-bar";
        bar.style.left = "50%";
        bar.style.top = pct(cy + ih / 2 + 0.24 * ih - by, bh);
        bar.style.width = pct(barW, bw);
        bar.style.height = pct(barH, bh);
        var fill = document.createElement("span");
        fill.className = "audio-bar-fill";
        bar.appendChild(fill);
        b.appendChild(bar);
        b._fill = fill;

        bar.addEventListener("click", function (e) {
            e.stopPropagation();
            var rc = bar.getBoundingClientRect();
            seek(b, Math.max(0, Math.min(1, (e.clientX - rc.left) / rc.width)));
        });
        b.addEventListener("click", function () { toggle(b); });
        fig.appendChild(b);
    }

    document.querySelectorAll(".audio-figure[data-audio-set]").forEach(function (fig) {
        var cfg = FIGURES[fig.getAttribute("data-audio-set")];
        if (!cfg) return;
        cfg.rows.forEach(function (r, i) {
            hotspot(fig, cfg, r, cfg.files[i], cfg.labels ? cfg.labels[i] : "row " + (i + 1));
        });
    });
})();
