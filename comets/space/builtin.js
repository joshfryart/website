/* The 3D viewer, built straight into this page instead of opening as a page inside a page. Made by build.py from the viewer's own files, whose drawing code is not changed.
   It lives in its own corner of the page (a shadow root), so its names and styles can't mix with the rest. The few browser things it asks for are handed to it here. */
window.openSpace = (host, HOME, tell, news) => {
  const real = window, root = host.attachShadow({mode: 'open'}); root.innerHTML = "<style>\n:host{color-scheme:dark;--bg:#0b0b0d;--panel:#141418;--lift:#212127;--line:#3b3a42;--edge:#77737f;--ink:#f4f0e8;--dim:#b3aea4;--sun:#ffd64a}\n*{box-sizing:border-box;min-width:0}\n.page{-webkit-text-size-adjust:100%;scrollbar-color:var(--line) var(--bg)}\n.page{height:100%;overflow-y:auto;margin:0;background:var(--bg);color:var(--ink);font:400 1rem/1.5 Archivo,system-ui,sans-serif;overflow-x:clip}\n::selection{background:var(--sun);color:#111}\nh1{font-size:1.25rem;line-height:1.1;font-weight:700;font-stretch:80%;margin:0}\nh2{font-size:1.0625rem;line-height:1.25;font-weight:600;margin:0}\nh3{font-size:1rem;line-height:1.3;font-weight:600;margin:0}\np,ul{margin:0;max-width:68ch}ul{padding-left:20px}li+li{margin-top:8px}\na{color:inherit;text-underline-offset:3px}[hidden]{display:none!important}\n.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}\n.quiet{color:var(--dim);font-size:.9375rem}\n.ic{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\n\n/* controls: one shape, three jobs. Plain button = do it. Joined row = choose one. Tick box = show or hide. */\nbutton,input,select{font:inherit;color:var(--ink);background:var(--lift);border:1px solid var(--line);border-radius:8px;min-height:44px;padding:6px 14px;max-width:100%}\nbutton{display:inline-flex;align-items:center;justify-content:center;text-align:center;gap:8px;cursor:pointer;line-height:1.2;touch-action:manipulation;transition:background-color .15s,border-color .15s,color .15s}\ninput::placeholder{color:var(--dim);opacity:1}select,input[type=date],input[type=time]{padding:6px 10px;font-variant-numeric:tabular-nums}\n@media(hover:hover){button:hover:not(:disabled),select:hover:not(:disabled){border-color:var(--edge);background:#2b2b32}}\nbutton:active:not(:disabled){background:#35343d}\n:focus-visible{outline:3px solid var(--sun);outline-offset:2px}\nbutton:disabled,select:disabled{opacity:.5;cursor:default}\n.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}\n.row>select,.row>input{flex:1 1 90px}#day{flex-grow:3}#hour{flex-grow:2}#pics{width:100%}.unit,.line{color:var(--dim)}\n.seg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;padding:2px;background:var(--bg);border:1px solid var(--line);border-radius:10px}\n.seg button{background:none;border-color:transparent;padding:6px 4px;font-stretch:88%;text-wrap:balance}\n.seg button[aria-selected=true],.seg button[aria-pressed=true]{background:var(--ink);color:#111;font-weight:600}\n#stand{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}#cams{grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}#cams button{white-space:nowrap;padding-inline:2px}\n.togs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,212px),1fr));gap:0 12px}.togs.two{grid-template-columns:repeat(2,minmax(0,1fr))}\n.tog{justify-content:flex-start;background:none;border-color:transparent;padding:6px 0;text-align:left;gap:10px}\n.box{display:grid;place-items:center;flex:none;width:22px;height:22px;border:1.5px solid var(--edge);border-radius:5px}.box .ic{width:16px;height:16px;stroke-width:3;visibility:hidden}\n.tog[aria-pressed=true] .box{background:var(--ink);border-color:var(--ink);color:#111}.tog[aria-pressed=true] .ic{visibility:visible}\n.tog[aria-pressed=false]{color:var(--dim)}\n.tog i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}.tog i.ring{background:none;border:2px solid var(--c)}.tog i.gem{width:10px;height:10px;margin:0 1px;border-radius:0;transform:rotate(45deg)}\n.tog i.solid,.tog i.dash{width:20px;height:0;border-radius:0;background:none;border-top:3px solid var(--c)}.tog i.dash{border-top-style:dashed}\n\n/* one screen: views on top, the picture, the clock, then one row of worded doors. A door opens one short panel between the clock and the row. */\n.app{position:relative;display:flex;flex-direction:column;height:100%;min-height:560px}\nheader{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:4px 16px 8px}\nh1{flex:1}header [role=tablist],#sharing{flex:1 0 100%}\n#sharing{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}#link{flex:1 1 200px}#copied{flex:1 0 100%;color:var(--dim);font-size:.9375rem}#copied:empty{display:none}\nmain{flex:1;display:flex;flex-direction:column;min-height:0}\n.map{flex:1;display:flex;flex-direction:column}\n.frame{position:relative;flex:1;min-height:110px}\n.stage{position:absolute;inset:0;background:#000}\ncanvas{position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}canvas:focus-visible{outline-offset:-3px}\n.over{position:absolute;left:16px;right:16px;top:10px;pointer-events:none;font-size:.9375rem;line-height:1.35;text-shadow:0 1px 3px #000,0 0 6px #000}\n.over b{display:block;font-size:1.375rem;line-height:1.2;font-stretch:85%;font-variant-numeric:tabular-nums}\n.zoom{position:absolute;right:12px;bottom:12px;display:flex;gap:8px}.zoom button{width:44px;min-width:44px;padding:0}\n.pickbar{position:absolute;left:12px;right:120px;bottom:12px;display:flex;pointer-events:none}\n#picked{pointer-events:auto;justify-content:flex-start;text-align:left;gap:12px;padding:6px 12px;border-color:var(--edge);white-space:nowrap}\n#pname{color:var(--sun);font-weight:600;font-stretch:90%;overflow:hidden;text-overflow:ellipsis}#picked[aria-expanded=true] .more{color:var(--dim)}\n.pickbar{flex-direction:column;align-items:flex-start;gap:6px}#lightdoor{pointer-events:auto;padding:6px 12px;border-color:var(--edge);white-space:nowrap}#lightdoor[aria-expanded=true]{background:var(--ink);color:#111}#picked{max-width:100%}\n#light-c{position:static;width:100%;height:176px;touch-action:pan-y;cursor:pointer}#light-now{font-size:.9375rem}.lkey{display:flex;gap:4px 16px;flex-wrap:wrap;font-size:.875rem;color:var(--dim)}.lkey i{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--c);margin-right:6px}.lkey .up{margin-left:auto}\n.bar{display:flex;gap:14px;align-items:center;padding:6px 16px}\n.bar input{flex:1;appearance:auto;padding:0;border:0;background:none;accent-color:var(--sun)}\n.play{background:var(--sun);border-color:var(--sun);color:#111;font-weight:600;min-width:104px}\n@media(hover:hover){.play:hover:not(:disabled){background:#ffe27d;border-color:#ffe27d}}.play:active:not(:disabled){background:#e9bf2f}\n.play .ic+.ic,.play[aria-pressed=true] .ic:first-child{display:none}.play[aria-pressed=true] .ic+.ic{display:block}\n\n.side{display:flex;flex-direction:column;flex:none}\n.dock{order:2;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;padding:4px 8px calc(4px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line)}\n.dock button{background:none;border-color:transparent;min-height:48px;padding:6px 2px;font-weight:600;font-stretch:88%}\n.dock button[aria-expanded=true]{background:var(--ink);color:#111}\n.panel{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;align-content:start;max-height:max(200px,min(46vh,100vh - 432px));max-height:max(200px,min(46svh,100svh - 432px));overflow-y:auto;overscroll-behavior:contain;padding:0 16px 14px;background:var(--panel);border-top:1px solid var(--line)}\n.phead{position:sticky;top:0;z-index:1;display:flex;gap:8px;align-items:center;padding:6px 0 2px;background:var(--panel)}.phead h2,.phead input{flex:1}\n.block{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}\n#pick0 strong,#pick1 strong{display:block;color:var(--sun);font-size:1.25rem;line-height:1.2;font-weight:600;font-stretch:90%;margin-bottom:6px;overflow-wrap:anywhere}\n#pick0 p+p,#pick1 p+p{margin-top:6px}#pick0 p:nth-of-type(n+3),#pick1 p:nth-of-type(n+3){color:var(--dim)}\n.panel:has(#tools:not([hidden])) .hint{display:none}\n#say:empty{display:none}#say{color:var(--sun)}\n#hits{display:grid;color:var(--dim)}#hits button{justify-content:flex-start;text-align:left;background:none;border-color:transparent;border-radius:0;border-bottom-color:var(--line);padding:6px 2px;color:var(--ink)}\n#tools button{flex:1 1 auto;padding:6px 10px;font-stretch:90%}\n.row.four{flex-wrap:nowrap}.row.four button{flex:1 1 0;padding-inline:4px;font-stretch:90%;white-space:nowrap}\n.steps{grid-auto-columns:auto}.steps button{white-space:nowrap;padding-inline:2px}.block h3{margin-top:8px}\n@media(max-width:480px){header [role=tablist] button{font-size:.9375rem}}\n@media(max-width:350px){.dock button{font-size:.9375rem}header{padding-inline:12px}.panel{padding-inline:12px}.bar{padding-inline:12px}}\n/* the keyboard covers the bottom of a phone, so the finder goes to the top while you type */\n@media(max-width:899px),(max-height:520px){.panel[data-typing=yes]{position:fixed;inset:var(--top,52px) 0 auto;z-index:6;max-height:50vh;max-height:50svh;border-top:0;border-bottom:1px solid var(--line);box-shadow:0 12px 32px #000c}.panel[data-typing=yes] .shut{display:inline-flex}}\n\n.notes{border-top:1px solid var(--line);background:var(--panel);padding:16px 16px 32px}.notes:focus{outline:none}\n.notes>*{max-width:900px;margin-inline:auto}\ndetails{border-bottom:1px solid var(--line)}\nsummary{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}\nsummary .ic{color:var(--dim);transition:transform .2s cubic-bezier(.16,1,.3,1)}details[open] summary .ic{transform:rotate(180deg)}\n.fold{padding:4px 0 24px}.fold table{margin:16px 0}.fold p+p{margin-top:8px}\n.src{font-size:.875rem;color:var(--dim);padding-top:20px}\ntable{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:10px 12px 10px 0;border-bottom:1px solid var(--line);vertical-align:top}th{font-weight:600;color:var(--dim)}\n.yes,.no{font-weight:600}.no{color:#ffa48c}.yes{color:#a5d977}\n@media(max-width:640px){thead{display:none}tr{display:grid;gap:2px;padding:12px 0;border-bottom:1px solid var(--line)}td{border:0;padding:0}td:first-child{font-weight:600}td:nth-child(2)::before,td:nth-child(3)::before{content:attr(data-h) \": \";color:var(--dim)}}\n\n/* room for two columns: a wide screen, or a phone on its side. The doors sit on top of the second column and one panel is always open. */\n@media(min-width:900px),(min-width:640px) and (max-height:520px){\n .app{min-height:300px}\n header{flex-wrap:nowrap;height:56px;padding:0 20px;gap:0 24px;border-bottom:1px solid var(--line)}\n h1{flex:none}header [role=tablist]{flex:0 1 480px;margin-inline:auto}#share{flex:none;order:1}\n #sharing{position:absolute;right:20px;top:52px;z-index:4;width:min(420px,90vw);padding:12px;background:var(--panel);border:1px solid var(--line);border-radius:10px}\n main{display:grid;grid-template-columns:minmax(0,1fr) clamp(280px,32vw,380px);grid-template-rows:minmax(0,1fr)}\n .map,.frame{min-height:0}.bar{padding:8px 20px}\n .side{min-height:0;background:var(--panel);border-left:1px solid var(--line)}\n .dock{order:0;padding:4px 8px;border-top:0;border-bottom:1px solid var(--line)}.dock button{font-size:.9375rem;font-stretch:84%}\n .panel{flex:1;max-height:none;border-top:0;padding:6px 20px 20px}.shut{display:none}\n}\n@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}\n\n/* inside the Comet tool: one row of views with Share beside it */\nh1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}header{position:relative}#now0{flex:none;padding:6px 12px}\n@media(max-width:899px){header{flex-wrap:nowrap;gap:8px;padding:8px 12px}header [role=tablist]{flex:1 1 0}#share{flex:none;order:1;padding:6px 10px}#sharing{position:absolute;left:8px;right:8px;top:calc(100% - 2px);z-index:4;padding:12px;background:var(--panel);border:1px solid var(--line);border-radius:10px}.bar{gap:10px;padding:6px 12px}}\n</style><div class=\"page\">\n<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\"><symbol id=\"plus\" viewBox=\"0 0 20 20\"><path d=\"M10 4v12M4 10h12\"></path></symbol><symbol id=\"minus\" viewBox=\"0 0 20 20\"><path d=\"M4 10h12\"></path></symbol><symbol id=\"down\" viewBox=\"0 0 20 20\"><path d=\"M4.5 7.5 10 13l5.5-5.5\"></path></symbol><symbol id=\"tick\" viewBox=\"0 0 20 20\"><path d=\"m4.5 10.5 3.7 3.7L15.5 6.5\"></path></symbol><symbol id=\"go\" viewBox=\"0 0 20 20\"><path d=\"M6 4v12l10-6z\" fill=\"currentColor\"></path></symbol><symbol id=\"hold\" viewBox=\"0 0 20 20\"><path d=\"M7 4.5v11M13 4.5v11\" stroke-width=\"3\"></path></symbol></svg>\n<div class=\"app\" id=\"top\">\n<header><h1>Comets in 3D</h1><button id=\"share\" aria-expanded=\"false\" aria-controls=\"sharing\">Share</button>\n<div role=\"tablist\" class=\"seg\" aria-label=\"Views\"><button role=\"tab\" id=\"t0\" aria-selected=\"true\" aria-controls=\"v0\">Any date</button><button role=\"tab\" id=\"t1\" aria-selected=\"false\" aria-controls=\"v1\">Through a camera</button><button role=\"tab\" id=\"t2\" aria-selected=\"false\" aria-controls=\"v2\">Into the Sun</button></div>\n<div id=\"sharing\" hidden><input id=\"link\" readonly aria-label=\"Link to this view\"><button id=\"unshare\">Close</button><span id=\"copied\" role=\"status\"></span></div></header>\n\n<main>\n<div class=\"map\">\n<div class=\"frame\">\n<section id=\"v0\" class=\"stage\" role=\"tabpanel\" aria-labelledby=\"t0\"><canvas id=\"sky\" tabindex=\"0\" aria-label=\"3D map of the Sun, planets, spacecraft and comets\"></canvas><div class=\"over\"><b id=\"date0\">Loading…</b><span id=\"count0\"></span></div><div class=\"zoom\"><button data-z=\"0,1.35\" aria-label=\"Zoom in\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#plus\"></use></svg></button><button data-z=\"0,.74\" aria-label=\"Zoom out\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#minus\"></use></svg></button></div></section>\n<section id=\"v1\" class=\"stage\" role=\"tabpanel\" aria-labelledby=\"t1\" hidden><canvas id=\"cam\" tabindex=\"0\" aria-label=\"What the camera should see, with the real picture when there is one\"></canvas><div class=\"over\"><b id=\"date1\"></b><span id=\"count1\"></span></div><div class=\"zoom\"><button data-z=\"1,1.35\" aria-label=\"Zoom in\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#plus\"></use></svg></button><button data-z=\"1,.74\" aria-label=\"Zoom out\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#minus\"></use></svg></button></div></section>\n<section id=\"v2\" class=\"stage\" role=\"tabpanel\" aria-labelledby=\"t2\" hidden><canvas id=\"near\" tabindex=\"0\" aria-label=\"3D path of comet MAPS near the Sun\"></canvas><div class=\"over\"><b id=\"date2\"></b><span id=\"count2\"></span></div><div class=\"zoom\"><button data-z=\"2,1.35\" aria-label=\"Zoom in\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#plus\"></use></svg></button><button data-z=\"2,.74\" aria-label=\"Zoom out\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#minus\"></use></svg></button></div></section>\n<div class=\"pickbar\" data-for=\"01\"><button id=\"lightdoor\" aria-expanded=\"false\" aria-controls=\"p-light\" hidden><svg class=\"ic\" viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M3 3v14h14M6 13l3-5 3 3 4-6\"></path></svg><span id=\"lightn\"></span></button><button id=\"picked\" aria-expanded=\"false\" aria-controls=\"p-find\" hidden><span id=\"pname\"></span><span class=\"more\">Facts</span></button></div>\n</div>\n<div class=\"bar\" data-for=\"01\"><button class=\"play\" id=\"play0\" aria-pressed=\"false\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#go\"></use></svg><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#hold\"></use></svg><span id=\"word0\">Play</span></button><input type=\"range\" id=\"time0\" min=\"0\" max=\"22280\" step=\"1\" value=\"17000\" aria-label=\"Date, 1980 to 2040\"><button id=\"now0\" hidden>Today</button></div>\n<div class=\"bar\" data-for=\"2\" hidden><button class=\"play\" id=\"play1\" aria-pressed=\"false\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#go\"></use></svg><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#hold\"></use></svg><span id=\"word1\">Play</span></button><input type=\"range\" id=\"time1\" min=\"1132.6\" max=\"1134.95\" step=\".005\" value=\"1134.2\" aria-label=\"Time\"></div>\n</div>\n\n<div class=\"side\">\n<nav class=\"dock\" aria-label=\"Controls\"><button data-door=\"find\" data-for=\"01\" aria-expanded=\"false\" aria-controls=\"p-find\">Find</button><button data-door=\"date\" data-for=\"01\" aria-expanded=\"false\" aria-controls=\"p-date\">Date</button><button data-door=\"show\" data-for=\"012\" aria-expanded=\"false\" aria-controls=\"p-show\">Show</button><button data-door=\"camera\" data-for=\"1\" aria-expanded=\"false\" aria-controls=\"p-camera\" hidden>Camera</button><button data-door=\"from\" data-for=\"2\" aria-expanded=\"false\" aria-controls=\"p-from\" hidden>Look from</button><button id=\"about\">About</button></nav>\n\n<section class=\"panel\" id=\"p-find\" aria-label=\"Find, and your pick\" data-typing=\"no\" hidden>\n <div class=\"phead\"><input type=\"search\" id=\"find\" placeholder=\"Find a comet or asteroid\" aria-label=\"Find a comet or asteroid\" autocomplete=\"off\" enterkeyhint=\"search\"><button class=\"shut\" data-shut=\"find\">Close</button></div>\n <div id=\"hits\" hidden></div>\n <div id=\"pick0\">Tap a dot to see which comet it is.</div><div id=\"pick1\" hidden></div>\n <p class=\"quiet hint\" data-for=\"0\">Drag to turn it, pinch or press + to zoom, tap a comet to pick it.</p>\n <div id=\"tools\" class=\"row\" hidden><button id=\"pass\" aria-label=\"Go to its closest pass\">Closest pass</button><button id=\"through\" aria-label=\"See it through a camera\">Through a camera</button><button id=\"drop\">Clear</button></div><div id=\"dtools\" class=\"row\" hidden><button id=\"dtime\">Go to its time</button><button id=\"dphotos\">Open photos</button><button id=\"dover\">Overlay the cameras</button><button id=\"ddrop\">Clear</button></div><p id=\"say\" role=\"status\"></p></section>\n\n<section class=\"panel\" id=\"p-light\" aria-labelledby=\"light-t\" hidden>\n <div class=\"phead\"><h2 id=\"light-t\"></h2><button class=\"shut\" data-shut=\"light\">Close</button></div>\n <p id=\"light-now\" role=\"status\"></p>\n <div class=\"lkey\"><span><i style=\"--c:#c98500\"></i>By eye</span><span><i style=\"--c:#3987e5\"></i>By camera</span><span class=\"up\">Up is brighter</span></div>\n <canvas id=\"light-c\" role=\"img\" aria-label=\"Brightness over time. The numbers for the chosen date are in the line above.\"></canvas>\n <div id=\"light-steps\" class=\"row four\" hidden><button id=\"light-prev\">Earlier part</button><button id=\"light-peak\">Brightest</button><button id=\"light-next\">Later part</button></div>\n <p id=\"light-say\" class=\"quiet\"></p>\n <p class=\"quiet\">Tap the chart to go to a date. Each dot is one reading, and the lines run through the middle ones. A smaller number is brighter: about 6 is the faintest you can see without help in a dark sky. People and cameras measure in different ways, and some cameras take in only the middle of a comet. So readings spread out, and a sudden jump in a line can come from who measured, not from the comet.</p>\n <p class=\"quiet\">Credit: <a href=\"https://cobs.si/\" target=\"_blank\" rel=\"noopener\">COBS Comet Observation Database</a>, <a href=\"https://creativecommons.org/licenses/by-nc-sa/4.0/\" target=\"_blank\" rel=\"noopener\">CC BY-NC-SA 4.0</a>, with thanks to its observers worldwide. Changed here: we left out readings marked uncertain, limits where the comet was not seen and nucleus-only ones, rounded the rest and added the middle lines. This chart and its data are shared under the same licence.</p></section>\n\n<section class=\"panel\" id=\"p-date\" aria-labelledby=\"h-date\" hidden>\n <div class=\"phead\"><h2 id=\"h-date\">Date and time</h2><button class=\"shut\" data-shut=\"date\">Close</button></div>\n <div class=\"row\"><input type=\"date\" id=\"day\" min=\"1980-01-01\" max=\"2040-12-31\" aria-label=\"Day\"><input type=\"time\" id=\"hour\" aria-label=\"Time, UTC\"><span class=\"unit\">UTC</span></div>\n <div class=\"seg steps\"><button data-s=\"-1\" aria-label=\"Back one day\">−1 day</button><button data-s=\"-.0416666667\" aria-label=\"Back one hour\">−1 h</button><button id=\"today\">Now</button><button data-s=\".0416666667\" aria-label=\"Forward one hour\">+1 h</button><button data-s=\"1\" aria-label=\"Forward one day\">+1 day</button></div>\n <label class=\"row line\">Play at<select id=\"speed\"><option value=\"0.0416667\">1 hour a second</option><option value=\"1\">1 day a second</option><option value=\"10\" selected>10 days a second</option><option value=\"60\">60 days a second</option></select></label>\n <p class=\"quiet\">Any date from 1980 to 2040</p></section>\n\n<section class=\"panel\" id=\"p-show\" aria-labelledby=\"h-show\" hidden>\n <div class=\"phead\"><h2 id=\"h-show\">Show</h2><button class=\"shut\" data-shut=\"show\">Close</button></div>\n <div class=\"togs two\" data-for=\"1\" hidden><button class=\"tog\" id=\"m3\" aria-pressed=\"true\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span>Real picture</button><button class=\"tog\" id=\"m0\" aria-pressed=\"true\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span>Comets</button><button class=\"tog\" id=\"m1\" aria-pressed=\"true\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span>Stars</button><button class=\"tog\" id=\"m2\" aria-pressed=\"true\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span>Planets</button></div>\n <div class=\"togs\" data-for=\"01\"><button class=\"tog\" id=\"k0\" aria-pressed=\"true\" style=\"--c:#8fd0ee\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"dot\"></i>Orbit shape measured</button><button class=\"tog\" id=\"k1\" aria-pressed=\"true\" style=\"--c:#e79bd0\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"ring\"></i>Orbit shape assumed</button><button class=\"tog\" id=\"k3\" aria-pressed=\"false\" style=\"--c:#a5d977\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"gem\"></i>Known asteroids</button><button class=\"tog\" id=\"m4\" hidden aria-pressed=\"false\">Known asteroids</button><button class=\"tog\" id=\"k2\" aria-pressed=\"false\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span>Sungrazer family only</button><button class=\"tog\" id=\"k4\" aria-pressed=\"false\" style=\"--c:#c9a5ff\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"ring\"></i>Dots flagged by AI</button></div>\n <div class=\"row\" data-for=\"0\" role=\"group\" aria-labelledby=\"h-mid\"><span id=\"h-mid\">In the middle</span><div class=\"seg\" style=\"flex:1 1 200px\"><button data-o=\"Sun\" aria-pressed=\"true\">Sun</button><button data-o=\"Earth\" aria-pressed=\"false\">Earth</button><button data-o=\"comet\" aria-pressed=\"false\">My pick</button></div></div>\n <p class=\"quiet\" data-for=\"0\">Distances are to scale. Dots are not: at true size you could not see them. Dim dots may be badly off on this date.</p>\n <div class=\"block\" data-for=\"2\" hidden><div class=\"togs\"><button class=\"tog\" id=\"n0\" aria-pressed=\"true\" style=\"--c:#8fd0ee\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"solid\"></i>Published orbit</button><button class=\"tog\" id=\"n1\" aria-pressed=\"true\" style=\"--c:#ff7a59\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"dot\"></i>Measured by two cameras</button><button class=\"tog\" id=\"n2\" aria-pressed=\"true\" style=\"--c:#e79bd0\"><span class=\"box\"><svg class=\"ic\" aria-hidden=\"true\"><use href=\"#tick\"></use></svg></span><i class=\"dash\"></i>Assumed from the family</button></div>\n <h3>Comet MAPS (C/2026 A1), April 2 to 4, 2026</h3>\n <p>The blue path comes from telescopes on the ground, before any of these cameras saw it.</p><p>The orange dots use no orbit at all, only where GOES-19 and STEREO-A saw it at the same moment.</p><p>The pink path is what you get from one camera if you only assume “it is a normal Kreutz comet” and fit its arrival time. The Sun is drawn to scale.</p></div></section>\n\n<section class=\"panel\" id=\"p-camera\" aria-labelledby=\"h-camera\" hidden>\n <div class=\"phead\"><h2 id=\"h-camera\">Camera</h2><button class=\"shut\" data-shut=\"camera\">Close</button></div>\n <div class=\"seg\" id=\"cams\"><button data-c=\"c3\">SOHO C3</button><button data-c=\"c1\">GOES-19</button><button data-c=\"cor2\">STEREO-A</button><button data-c=\"cor2b\">STEREO-B</button><button data-c=\"c2\">SWFO-L1</button></div>\n <select id=\"pics\" aria-label=\"Real pictures\"></select>\n <div class=\"row four\"><button id=\"prev\" aria-label=\"Earlier picture\">Earlier</button><button id=\"next\" aria-label=\"Later picture\">Later</button><button id=\"onit\" aria-label=\"Zoom on my pick\">My pick</button><button id=\"whole\" aria-label=\"Whole picture\">Whole</button></div>\n <p id=\"cap1\" class=\"quiet\"></p></section>\n\n<section class=\"panel\" id=\"p-from\" aria-labelledby=\"h-from\" hidden>\n <div class=\"phead\"><h2 id=\"h-from\">Look from</h2><button class=\"shut\" data-shut=\"from\">Close</button></div>\n <div class=\"seg\" id=\"stand\"><button data-c=\"\">The side</button><button data-c=\"GOES-19\">GOES-19</button><button data-c=\"SOHO\">SOHO</button><button data-c=\"STEREO-A\">STEREO-A</button></div></section>\n</div>\n</main>\n</div>\n<!--RESULTS--><section class=\"notes\" id=\"notes\" tabindex=\"-1\" aria-label=\"About this page\">\n<p><button id=\"up\">Back to the picture</button></p>\n<details><summary><h2>What can still be off</h2><svg class=\"ic\"><use href=\"#down\"></use></svg></summary><div class=\"fold\"><ul><li>A match with NASA shows the sums are right. It does not prove a poorly watched comet was really there.</li><li>Dim dots are comets on old or brief sightings, far from their date. They can be badly off. Tap one to see how sure its orbit is.</li><li>For a few comets that Jupiter pulled hard, the “closest to the Sun” date shown can be a different pass from the nearest one. In a test it was 9 of 5,078 dates. The dot is still in the right place.</li><li>Almost every comet SOHO found was watched too briefly to measure the shape of its path, so a standard one is assumed.</li><li>The page uses more than one NASA orbit for 153 comets, and picks the one set nearest your date, so the dot can jump when it switches. NASA’s own two orbits for comet 252P are up to 0.15 AU apart.</li><li>Broken-off pieces appear only from the day they were first told apart.</li><li>Spacecraft appear days to months after launch, and are left out where NASA’s own path for them jumps: SOHO for five days in August 1998, STEREO-B from August 2016. NASA gives the paths of SOHO, STEREO-A and SWFO-L1 only some weeks or months ahead. The weekly check adds what is new, and past that they are left out.</li><li>Small sungrazers stop at their closest pass. Four that fell apart stop there too: LINEAR (C/1999 S4), Elenin, ISON and MAPS. Others that broke up, like ATLAS (C/2019 Y4), keep going as if whole.</li><li>Asteroid places come from NASA’s one current orbit for each. After a close pass by Earth the later path is less sure, most of all for 2024 YR4 after December 2032.</li><li>GOES-19 after January 24, 2027 is our own estimate. NASA lists no places for it yet.</li><li>Most small comets SOHO has found since about 2010 have no published orbit, so they are not here.</li><li>This page does not find new comets.</li></ul></div></details>\n<details><summary><h2>How well do the places hold up?</h2><svg class=\"ic\"><use href=\"#down\"></use></svg></summary><div class=\"fold\"><p>The pass marks were written before anything was compared. The numbers come from this page’s own code, checked against fresh answers from NASA’s Horizons service, a second star catalogue, and the pictures themselves.</p>\n<table><thead><tr><th>What</th><th>Checked</th><th>Worst miss</th><th>Result</th></tr></thead><tbody><tr><td data-h=\"What\">Planets</td><td data-h=\"Checked\">320 random times</td><td data-h=\"Worst miss\">31,000 km, for Uranus</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Spacecraft</td><td data-h=\"Checked\">Every day each one is drawn (30,530 places), and 200 random times</td><td data-h=\"Worst miss\">10,300 km for SOHO, over three days in February 1999. Otherwise under 3,000</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Comets, against the NASA orbit each uses</td><td data-h=\"Checked\">1,671 places, 275 comets</td><td data-h=\"Worst miss\">150,000 km, 0.001 of the Earth–Sun distance</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Asteroids</td><td data-h=\"Checked\">864 places, and 4,032 more by the reviewer, all 72 asteroids</td><td data-h=\"Worst miss\">7,800 km, for 2000 BD19</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Asteroids passing close to Earth</td><td data-h=\"Checked\">All 23 passes within 0.05 AU on NASA’s list, 1980 to 2040</td><td data-h=\"Worst miss\">5,300 km, for Ryugu in 2033, 7 million km away</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Directions from the cameras</td><td data-h=\"Checked\">200</td><td data-h=\"Worst miss\">12 arcseconds, a fifth of a SOHO picture dot</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Stars</td><td data-h=\"Checked\">298 stars, in 1980, 2000 and 2040</td><td data-h=\"Worst miss\">23 arcseconds, for Alpha Centauri</td><td data-h=\"Result\" class=\"yes\">Pass</td></tr>\n<tr><td data-h=\"What\">Stars on the real pictures</td><td data-h=\"Checked\">394 pictures, about 12,600 star marks</td><td data-h=\"Worst miss\">Typical 0.2 of a picture dot</td><td data-h=\"Result\" class=\"no\">306 pictures pass. The other 88 say why under the picture</td></tr>\n<tr><td data-h=\"What\">Comet heads on the real pictures</td><td data-h=\"Checked\">30 pictures of known comets</td><td data-h=\"Worst miss\">By eye, every mark sits on the head wherever the head can be seen. For one, only the tail shows past the blocking disc</td><td data-h=\"Result\" class=\"no\">Partly. A blind search landed within 4 dots on the clear ones, was pulled down the tail on over-bright ones, and lost a few</td></tr>\n</tbody></table>\n<p>We also broke things on purpose: a clock one hour wrong, the wrong spacecraft, a mirrored picture, another comet’s orbit and more. Each was caught, with one limit: Jupiter and the planets beyond move so little in an hour that a one-hour clock error would not show there. The first full run failed three marks. Two spacecraft were off on a few days and comet directions were too coarse. Then an independent reviewer, with its own code, found spacecraft drawn wrong in their first days after launch, comets using an orbit that was not the nearest one, and broken pieces drawn before they existed. Those were fixed and tested again on new random dates. Its second look found the places right, plus three broken pieces shown too early, now fixed, and speeds off near Jupiter, now within 2%. A third look found no wrong place that this page doesn’t mention. The asteroids came later and got their own review: every place it tried held up, but some closest-pass dates in the text named the wrong pass, now fixed.</p></div></details>\n<details><summary><h2>What is in it</h2><svg class=\"ic\"><use href=\"#down\"></use></svg></summary><div class=\"fold\"><ul><li>Every comet on NASA JPL’s list that comes within 60 AU of the Sun between 1980 and 2040: 3,694 of them, plus the interstellar visitor ’Oumuamua.</li><li>The planets’ pulls on each comet, taken from NASA’s own calculations. In between, the page moves things along orbits that stay within about 0.001 AU of NASA’s.</li><li>Brightness readings for 1,433 comets, from the COBS Comet Observation Database (<a href=\"https://cobs.si/\" target=\"_blank\" rel=\"noopener\">cobs.si</a>), shared under <a href=\"https://creativecommons.org/licenses/by-nc-sa/4.0/\" target=\"_blank\" rel=\"noopener\">CC BY-NC-SA 4.0</a>. Read on December 29, 2026.</li><li>72 known asteroids, off until you switch them on: the brightest ones, well-tracked ones that pass very close to the Sun, most of those a spacecraft has visited, and a few famous ones like Apophis. The page has only these, out of more than a million known.</li><li>What five sun-watching cameras should see on any date they were working.</li><li>394 real pictures: 376 from SOHO, about one a month from 1996 to 2026 plus some known comet passes, and 18 of comet MAPS from GOES-19 and STEREO-A, April 2 to 4, 2026.</li><li>Stars that drift with the years, as real stars do.</li></ul></div></details>\n<p class=\"src\">Orbits and spacecraft places: NASA JPL small-body list and Horizons, read December 25, 2026. Pictures: ESA/NASA SOHO LASCO, NOAA GOES-19 CCOR-1, NASA STEREO-A COR2, with the steady glow taken out. Stars: HYG database (Hipparcos, Yale and Gliese lists), by David Nash, CC BY-SA 4.0. Second star list for the check: Yale Bright Star Catalogue.</p></section>\n<!--/RESULTS-->\n</div>";
  const facts = {screen: 0, timer: 0, ran: 0, step: 'files', err: ''}, fail = (...a) => { facts.err ||= a.map(x => x?.message || x).join(' ').slice(0, 120); tell({type: 'oops', text: facts.err}); };
  let all = 0, got = 0;
  const api = ((window, document, location, console, fetch, requestAnimationFrame, cancelAnimationFrame) => {
// Orbit maths. Places are in AU, Sun's centre at 0, axes = ecliptic of J2000. Times are Julian dates minus 2450000, in TDB (the clock NASA's orbits use).
const GM = 132712440041.94 * 86400 ** 2 / 149597870.7 ** 3, K = Math.sqrt(GM), RAD = Math.PI / 180, C_AU = 173.14463267424; // light travels C_AU in a day

function orient(i, node, peri) {               // unit vectors: towards perihelion, and 90 degrees further on
  const ci = Math.cos(i * RAD), si = Math.sin(i * RAD), co = Math.cos(node * RAD), so = Math.sin(node * RAD), cw = Math.cos(peri * RAD), sw = Math.sin(peri * RAD);
  return [co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si, -co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si];
}
const makeOrbit = (q, e, i, node, peri, tp) => ({ q, e, i, node, peri, tp, a: orient(i, node, peri) });

let _c = .5, _s = 1 / 6;                        // Stumpff functions
function stumpff(z) {
  if (Math.abs(z) < 1e-3) { _c = .5 - z / 24 + z * z / 720 - z * z * z / 40320; _s = 1 / 6 - z / 120 + z * z / 5040 - z * z * z / 362880; }
  else if (z > 0) { const r = Math.sqrt(z), h = Math.sin(r / 2); _c = 2 * h * h / z; _s = (r - Math.sin(r)) / (z * r); }
  else { const r = Math.sqrt(-z); _c = (Math.cosh(r) - 1) / -z; _s = (Math.sinh(r) - r) / (-z * r); }
}
// Where a body on this orbit is at time t. One solver for every shape (universal variable), kept inside a bracket so it cannot run away.
function placeOf(o, t, out) {
  const q = o.q, e = o.e, al = (1 - e) / q; let dt = t - o.tp;
  if (al > 0) { const P = 2 * Math.PI / (K * al * Math.sqrt(al)); dt -= P * Math.round(dt / P); }
  const sg = dt < 0 ? -1 : 1, M = K * Math.abs(dt); let lo = 0, hi = M / q, x = Math.min(Math.cbrt(6 * M / (e || 1e-9)), hi);
  if (al > 0) hi = Math.min(hi, Math.PI / Math.sqrt(al) * 1.0000001); else if (al < 0) { const m = Math.sqrt(-al); hi = Math.min(hi, (Math.asinh(M * m * m * m / e) + 2) / m); } if (x > hi) x = hi;
  for (let n = 0; n < 80; n++) {
    stumpff(al * x * x); const f = e * x * x * x * _s + q * x - M; if (f > 0) hi = x; else lo = x;
    let y = x - f / (e * x * x * _c + q); if (!(y >= lo && y <= hi)) y = (lo + hi) / 2;
    const d = Math.abs(y - x); x = y; if (d <= 1e-14 * (1 + x)) break;
  }
  stumpff(al * x * x); const X = q - x * x * _c, Y = sg * Math.sqrt(q * (1 + e)) * (x - al * x * x * x * _s), a = o.a;
  out[0] = X * a[0] + Y * a[3]; out[1] = X * a[1] + Y * a[4]; out[2] = X * a[2] + Y * a[5]; return out;
}
// A chain is a list of orbits, each exact at its own time t. In between, the two neighbours are blended, so the planets' pulls are followed without jumps.
const _p = [0, 0, 0];
const makeChain = rows => rows.map(r => ({ t: r[0], ...makeOrbit(...r.slice(1)) }));
function chainPlace(ch, t, out) {               // null when t is outside the chain
  const n = ch.length; if (!n || t < ch[0].t - .01 || t > ch[n - 1].t + 15) return null; // up to 15 days past the last orbit is still good
  let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ch[m].t <= t) a = m; else b = m; }
  placeOf(ch[a], t, out); if (a === b) return out;
  const s = Math.max(0, Math.min(1, (t - ch[a].t) / (ch[b].t - ch[a].t))), w = s * s * (3 - 2 * s);
  if (w > 0) { placeOf(ch[b], t, _p); out[0] += w * (_p[0] - out[0]); out[1] += w * (_p[1] - out[1]); out[2] += w * (_p[2] - out[2]); }
  return out;
}
function chainSpeed(ch, t) {                     // AU a day; the two orbits' own speeds, mixed evenly by time: a steady pull puts one too fast and the other too slow, and this cancels it
  const n = ch.length, h = 1e-4, q = [0, 0, 0], r = [0, 0, 0]; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ch[m].t <= t) a = m; else b = m; }
  const v = o => { placeOf(o, t - h, q); placeOf(o, t + h, r); return r.map((x, i) => (x - q[i]) / 2 / h); }, A = v(ch[a]); if (a === b) return Math.hypot(...A);
  const B = v(ch[b]), w = Math.max(0, Math.min(1, (t - ch[a].t) / (ch[b].t - ch[a].t))); return Math.hypot(...A.map((x, i) => x + w * (B[i] - x)));
}
const chainOrbit = (ch, t) => { let b = ch[0]; for (const o of ch) if (Math.abs(o.t - t) < Math.abs(b.t - t)) b = o; return b; };

// Clocks. Leap seconds since 1980: [first day of the new offset, TAI minus UTC]
const LEAPS = [['1980-01-01', 19], ['1981-07-01', 20], ['1982-07-01', 21], ['1983-07-01', 22], ['1985-07-01', 23], ['1988-01-01', 24], ['1990-01-01', 25], ['1991-01-01', 26], ['1992-07-01', 27], ['1993-07-01', 28], ['1994-07-01', 29], ['1996-01-01', 30], ['1997-07-01', 31], ['1999-01-01', 32], ['2006-01-01', 33], ['2009-01-01', 34], ['2012-07-01', 35], ['2015-07-01', 36], ['2017-01-01', 37]].map(r => [Date.parse(r[0]), r[1]]);
const leap = ms => { let v = 19; for (const [a, b] of LEAPS) if (ms >= a) v = b; return (v + 32.184) * 1000; };
const tdb = ms => (ms + leap(ms)) / 864e5 + 2440587.5 - 2450000;          // UTC milliseconds to our time
const utc = t => { const m = (t + 2450000 - 2440587.5) * 864e5; return m - leap(m - 60000); };

// The Moon pulls Earth up to 4,700 km off the point the orbit is given for. Main terms only.
function moonPull(t, out) {
  const d = t - 1545, S = x => Math.sin(x * RAD), C = x => Math.cos(x * RAD), L = 218.316 + 13.176396 * d, m = 134.963 + 13.064993 * d, D = 297.85 + 12.190749 * d, F = 93.272 + 13.22935 * d, Ms = 357.529 + .98560028 * d;
  const lon = L + 6.289 * S(m) + 1.274 * S(2 * D - m) + .658 * S(2 * D) - .186 * S(Ms) - 3.82e-5 * d, lat = 5.128 * S(F), r = (385001 - 20905 * C(m) - 3699 * C(2 * D - m) - 2956 * C(2 * D)) / 149597870.7 / 82.30057;
  out[0] = -r * C(lat) * C(lon); out[1] = -r * C(lat) * S(lon); out[2] = -r * S(lat); return out;
}
const EPS = 84381.448 / 3600 * RAD;
// GOES-19 hangs over one spot on Earth's equator, 42,164 km from Earth's centre (89.5 W, then 75.2 W from April 2025)
// GOES-19 was moved from 89.5 to 75.2 degrees west between March 22 and April 2, 2025
const GOES_WEST = [[10757.3, 89.45], [10758.04, 89.11], [10758.83, 88.61], [10759.62, 87.83], [10760.42, 86.77], [10761.21, 85.45], [10762, 83.9], [10762.79, 82.16], [10763.58, 80.35], [10764.38, 78.62], [10765.17, 77.08], [10765.96, 75.83], [10766.75, 74.88], [10767.54, 74.97], [10768.33, 75.2]];
function goesWest(t) { const G = GOES_WEST; if (t <= G[0][0]) return G[0][1]; for (let i = 1; i < G.length; i++) if (t < G[i][0]) { const [a, b] = G[i - 1], [c, d] = G[i]; return b + (d - b) * (t - a) / (c - a); } return 75.2; }
function goesOffset(t, out) {
  const ut = t - 69.184 / 86400 - 1545, th = (280.46061837 + 360.98564736629 * ut - goesWest(t)) * RAD - 2 * Math.PI * ut / 9412500, r = 42164 / 149597870.7, x = r * Math.cos(th), y = r * Math.sin(th);
  out[0] = x; out[1] = y * Math.cos(EPS); out[2] = -y * Math.sin(EPS); return out;
}
// Smooth curve through evenly spaced places (four-point cubic)
function sampled(s, t, out) {
  const k = (t - s.t0) / s.step, n = s.p.length; if (k < 0 || k > n - 1) return null;
  const i = Math.max(1, Math.min(n - 3, Math.floor(k))), f = k - i, A = s.p[i - 1], B = s.p[i], C = s.p[i + 1], D = s.p[i + 2];
  const a = -f * (f - 1) * (f - 2) / 6, b = (f + 1) * (f - 1) * (f - 2) / 2, c = -(f + 1) * f * (f - 2) / 2, d = (f + 1) * f * (f - 1) / 6;
  for (let j = 0; j < 3; j++) out[j] = a * A[j] + b * B[j] + c * C[j] + d * D[j]; return out;
}

// What a camera sees. Angles are measured from the Sun's centre: x to solar west, y to solar north, in arcseconds on a flat (tangent) picture.
const POLE = (() => { const ra = 286.13 * RAD, de = 63.87 * RAD, x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de), c = Math.cos(EPS), s = Math.sin(EPS); return [x, c * y + s * z, -s * y + c * z]; })();
function facing(cam) {                          // axes for a camera at cam looking at the Sun
  const L = Math.hypot(...cam), s = cam.map(v => -v / L), P = POLE; let w = [s[1] * P[2] - s[2] * P[1], s[2] * P[0] - s[0] * P[2], s[0] * P[1] - s[1] * P[0]]; const m = Math.hypot(...w); w = w.map(v => v / m);
  return { s, w, n: [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]] };
}
function onSky(f, d) { const z = d[0] * f.s[0] + d[1] * f.s[1] + d[2] * f.s[2]; if (z <= 0) return null; return [(d[0] * f.w[0] + d[1] * f.w[1] + d[2] * f.w[2]) / z / RAD * 3600, (d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2]) / z / RAD * 3600]; }
// Direction from a camera to something that moves, seen where it was when its light left. fn(t, out) gives its place.
function sight(fn, cam, t) { const p = [0, 0, 0]; let lt = 0, d = null; for (let n = 0; n < 4; n++) { if (!fn(t - lt, p)) return null; d = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]]; lt = Math.hypot(...d) / C_AU; } return d; }

function fromState(t, r, v) {                   // orbit from a place and a speed (used when the data files are built)
  const x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = Math.hypot(...r), h = x(r, v), H = Math.hypot(...h), ev = x(v, h).map((a, i) => a / GM - r[i] / R);
  const al = 2 / R - dot(v, v) / GM, q = H * H / GM / (1 + Math.hypot(...ev)), e = 1 - al * q, u = dot(r, v) / K, m = Math.sqrt(Math.abs(al));
  const i = Math.acos(h[2] / H), om = Math.atan2(h[0], -h[1]), n = [Math.cos(om), Math.sin(om), 0], w = Math.atan2(dot(x(n, ev), h) / H, dot(n, ev));
  const X = m < 1e-9 ? u / e : al > 0 ? Math.atan2(u * m, 1 - R * al) / m : Math.asinh(u * m / e) / m; stumpff(al * X * X);
  return [q, e, i / RAD, (om / RAD + 360) % 360, (w / RAD + 360) % 360, t - (e * X ** 3 * _s + q * X) / K];
}
if (typeof module !== 'undefined') module.exports = { GM, RAD, C_AU, EPS, placeOf, makeOrbit, makeChain, chainPlace, chainOrbit, tdb, utc, moonPull, goesOffset, sampled, facing, onSky, sight, fromState };

// Where everything is. The page draws only what these functions return.
const Model = (() => {
  const M = { comets: [], rocks: [], solid: {}, stars: [], pics: {}, T0: -5760.499, T1: 16520.499 }; // Jan 1, 1980 to Dec 31, 2040
  const PLANETS = M.PLANETS = [['Mercury', '#b9a78e', .39], ['Venus', '#efe0b0', .72], ['Earth', '#f4f0e8', 1], ['Mars', '#e08a5a', 1.52], ['Jupiter', '#dcb98c', 5.2], ['Saturn', '#e3cf9a', 9.5], ['Uranus', '#a9dbe0', 19.2], ['Neptune', '#86a6ec', 30.1]];
  const CRAFT = M.CRAFT = ['SOHO', 'STEREO-A', 'STEREO-B', 'SWFO-L1', 'GOES-19'];
  const T = d => tdb(Date.parse(d + 'Z')), _a = [0, 0, 0], _b = [0, 0, 0];
  // half: half the width of the picture in degrees; block: radius of the blocked middle in degrees
  M.CAMS = {
    c3: { name: 'SOHO C3', at: 'SOHO', from: T('1996-01-16T00:00'), to: T('2027-01-28T00:00'), half: 8, block: .98, gaps: [[T('1998-06-25T00:00'), T('1998-10-22T00:00')], [T('1998-12-21T00:00'), T('1999-02-02T00:00')]] },
    c1: { name: 'GOES-19 CCOR-1', at: 'GOES-19', from: T('2024-09-19T00:00'), to: T('2040-12-31T00:00'), half: 5.6, block: 1, gaps: [] },
    cor2: { name: 'STEREO-A COR2', at: 'STEREO-A', from: T('2007-01-26T12:00'), to: T('2027-04-01T00:00'), half: 4.1, block: .55, gaps: [[T('2014-10-01T00:00'), T('2015-11-15T00:00')]] },
    cor2b: { name: 'STEREO-B COR2', at: 'STEREO-B', from: T('2007-01-26T12:00'), to: T('2014-10-01T00:00'), half: 4.1, block: .55, gaps: [] },
    c2: { name: 'SWFO-L1 CCOR-2', at: 'SWFO-L1', from: T('2026-01-24T00:00'), to: T('2027-01-23T00:00'), half: 5.6, block: 1, gaps: [] }
  };
  M.load = async get => {
    const [s, st, c, p, n, a] = await Promise.all(['solid.json', 'stars.json', 'comets.json', 'pictures.json', 'maps.json', 'asteroids.json'].map(get));
    for (const k in s) M.solid[k] = Array.isArray(s[k]) ? makeChain(s[k]) : s[k];
    M.stars = st.map(r => ({ ra: r[0], de: r[1], pa: r[2], pd: r[3], mag: r[4], name: r[5] || '', u: [0, 0, 0] })); M.starYear = null; M.moveStars(9000);
    M.comets = c.map((r, i) => ({ i, name: r[0], par: r[1], fam: r[2], sig: r[3], first: r[4], last: r[5], m1: r[6], k1: r[7], tp: r[8], q: r[9], gone: r[10], end: r[11], ch: makeChain(r[12]), fits: r[13], born: r[14] == null ? null : r[14] + .001 }));
    // known asteroids: same chains of orbits, told apart by rock: true
    M.rocks = a.map((r, i) => ({ i, rock: true, name: r[0], H: r[1], G: r[2] == null ? .15 : r[2], code: r[3], first: r[4], last: r[5], par: 0, fam: 0, sig: null, fits: [], born: null, end: null, tp: r[6][0][6], q: r[6][0][1], ch: makeChain(r[6]) }));
    M.maps = n; M.famOrbit = makeOrbit(...n.famTime); M.mapsComet = M.comets.find(c => c.name.startsWith('C/2026 A1'));
    for (const k in p) { M.pics[k] = p[k]; M.pics[k].frames = p[k].frames.map(f => ({ file: f[0], ms: f[1], t: tdb(f[1]), aim: f[2], held: f[3], within: f[4], miss: f[5], ok: f[6], note: f[7] || '', all: f[8] })); }
    return M;
  };
  // the weekly check's file: comets that are new or whose orbit changed since comets.json was made, and later places for the spacecraft
  M.patch = u => {
    if (u?.v !== 1) return M; const put = r => ({ name: r[0], par: r[1], fam: r[2], sig: r[3], first: r[4], last: r[5], m1: r[6], k1: r[7], tp: r[8], q: r[9], gone: r[10], end: r[11], ch: makeChain(r[12]), fits: r[13], born: r[14] == null ? null : r[14] + .001 });
    if (u.comets?.length) { const at = new Map(M.comets.map((c, i) => [c.name, i])); for (const { row, was } of u.comets) { const i = at.get(row[0]) ?? at.get(was); if (i == null) M.comets.push(put(row)); else M.comets[i] = put(row); } M.comets.sort((a, b) => a.tp - b.tp); M.comets.forEach((c, i) => { c.i = i; }); M.mapsComet = M.comets.find(c => c.name.startsWith('C/2026 A1')); }
    const later = (k, end) => { for (const c of Object.values(M.CAMS)) if (c.at === k) c.to = Math.max(c.to, Math.min(M.T1, end - 2)); if (WORK[k]?.[1]) WORK[k][1] = Math.max(WORK[k][1], end); };
    for (const k of ['SOHO', 'SWFO-L1']) { const s = M.solid[k], n = u.paths?.[k]; if (!s || !n || n.step !== s.step) continue; const i = (n.t0 - s.t0) / s.step; if (i % 1 || i < 0 || i > s.p.length || i + n.p.length <= s.p.length) continue; s.p = [...s.p.slice(0, i), ...n.p]; later(k, s.t0 + (s.p.length - 1) * s.step); }
    const a = u.paths?.['STEREO-A'], s = M.solid['STEREO-A']; if (a?.rows?.length > 1 && s && a.end > s[s.length - 1].t + 15 && a.rows[0][0] <= s[s.length - 1].t + 15) { M.solid['STEREO-A'] = [...s.filter(o => o.t < a.rows[0][0]), ...makeChain(a.rows)]; later('STEREO-A', a.end); }
    return M;
  };
  // stars drift a little over the years
  M.moveStars = t => {
    if (M.starYear !== null && Math.abs(t - M.starYear) < 180) return; M.starYear = t; const y = (t - 1545) / 365.25 / 3.6e6, ce = Math.cos(EPS), se = Math.sin(EPS);
    for (const s of M.stars) { const d = (s.de + s.pd * y) * RAD, a = (s.ra + s.pa * y / Math.cos(s.de * RAD)) * RAD, x = Math.cos(d) * Math.cos(a), q = Math.cos(d) * Math.sin(a), z = Math.sin(d); s.u[0] = x; s.u[1] = ce * q + se * z; s.u[2] = ce * z - se * q; }
  };
  // place of the Sun, a planet or a spacecraft at time t; null when it was not flying or its path is not known
  // when each spacecraft is drawn: from a little after launch, once NASA's path for it is smooth, to where the path ends or stops being trustworthy
  const WORK = M.WORK = { SOHO: [66], 'STEREO-A': [4125, 11497], 'STEREO-B': [4125, 7616], 'SWFO-L1': [10956], 'GOES-19': [10512] };
  M.place = (k, t, out = [0, 0, 0]) => {
    const w = WORK[k]; if (w && (t < w[0] || t > w[1])) return null; if (k === 'SOHO' && t > 1044 && t < 1050) return null; // NASA's own path jumps 25,000 km here, while SOHO was out of control in August 1998
    if (k === 'Sun') { out[0] = out[1] = out[2] = 0; return out; }
    if (k === 'Earth') { if (!chainPlace(M.solid.EMB, t, out)) return null; moonPull(t, _a); for (let i = 0; i < 3; i++) out[i] += _a[i]; return out; }
    if (k === 'GOES-19') { if (!M.place('Earth', t, out)) return null; goesOffset(t, _b); for (let i = 0; i < 3; i++) out[i] += _b[i]; return out; }
    const s = M.solid[k]; if (Array.isArray(s)) { const p = chainPlace(s, t, out); if (p) return p; }
    const near = Array.isArray(s) || !s ? M.solid[k + ' near Earth'] : s; if (!near) return null;
    if (!sampled(near, t, _b)) return null; const d = [..._b]; if (!M.place('Earth', t, out)) return null; for (let i = 0; i < 3; i++) out[i] += d[i]; return out;
  };
  M.comet = (c, t, out = [0, 0, 0]) => c.end && t > c.end || c.born != null && t < c.born ? null : chainPlace(c.ch, t, out);
  const v0 = [0, 0, 0], v1 = [0, 0, 0];
  M.speed = (c, t) => M.comet(c, t, v1) ? chainSpeed(c.ch, t) : 0; // AU a day
  M.orbit = (c, t) => chainOrbit(c.ch, t);
  // the pass by the Sun nearest to time t, read from the orbit at the pass itself; far: that pass is outside the dates on this page, so it is only rough
  M.pass = (c, t) => {
    if (c.rock) return M.rockPass(c, t);
    const n = c.ch.length, a = c.ch[0].t - 15, b = c.ch[n - 1].t + 15; let u, q; const settle = s => { u = s; q = c.q;
    for (let i = 0; i < 20; i++) { // orbits change slowly, so read between the two on each side
      let j = 0; while (j < n - 2 && c.ch[j + 1].t <= u) j++; const A = c.ch[j], B = c.ch[Math.min(n - 1, j + 1)], w = A === B ? 0 : Math.max(0, Math.min(1, (u - A.t) / (B.t - A.t))), same = Math.abs(A.tp - B.tp) < 100, x = same ? A.tp + w * (B.tp - A.tp) : w < .5 ? A.tp : B.tp;
      q = same ? A.q + w * (B.q - A.q) : w < .5 ? A.q : B.q; const d = Math.abs(x - u); u = x; if (d < 1e-6) break;
    } };
    const o = M.orbit(c, t), P = o.e < .98 ? Math.sqrt((o.q / (1 - o.e)) ** 3) * 365.25 : 0; settle(o.tp); let best = [u, q];
    if (P) for (const s of [u - P, u + P]) { settle(s); if (Math.abs(u - t) < Math.abs(best[0] - t) && u > a && u < b) best = [u, q]; } // of the passes on either side, the nearer one
    [u, q] = best;
    const far = u < a || u > b;
    if (!far && q < .05) { const r = x => { const p = chainPlace(c.ch, x, v0); return p ? Math.hypot(p[0], p[1], p[2]) : 9; }; let l = u - .03, h = u + .03; for (let i = 0; i < 50; i++) { const x = l + (h - l) * .382, y = l + (h - l) * .618; if (r(x) < r(y)) h = y; else l = x; } u = (l + h) / 2; q = r(u); } // sungrazers: the lowest point of the path itself
    if (far && Math.abs(u - c.tp) < 400) { u = c.tp; q = c.q; } // JPL's own listed pass
    return { t: u, q, far };
  };
  // the same for an asteroid, whose year can be shorter than the gaps in its chain: the lowest point of its path nearest to t
  M.rockPass = (c, t) => {
    const o = M.orbit(c, t), P = Math.sqrt((o.q / (1 - o.e)) ** 3) * 365.25, a = c.ch[0], b = c.ch[c.ch.length - 1], r = u => { const p = u < a.t ? placeOf(a, u, v0) : u > b.t + 15 ? placeOf(b, u, v0) : chainPlace(c.ch, u, v0); return Math.hypot(p[0], p[1], p[2]); }, n = 240, h = 1.2 * P / n; let best = null;
    const low = m => { let l = m - h, u = m + h; for (let i = 0; i < 50; i++) { const x = l + (u - l) * .382, y = l + (u - l) * .618; if (r(x) < r(y)) u = y; else l = x; } return (l + u) / 2; };
    for (let i = -n / 2, x = r(t + (i - 1) * h), y = r(t + i * h); i <= n / 2; i++) { const z = r(t + (i + 1) * h); if (y <= x && y < z && y < o.q / (1 - o.e)) { const m = low(t + i * h); if (best === null || Math.abs(m - t) < Math.abs(best - t)) best = m; } x = y; y = z; }
    const u = best ?? low(t + (o.tp - t) % P); return { t: u, q: r(u), far: u < a.t || u > b.t + 15 };
  };
  // JPL's own orbits for one comet, each fitted near a different year; the one used on date t
  M.fit = (c, t) => c.fits.length ? c.fits.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : null;
  M.watched = (c, t) => { if (c.fits.length) return Math.abs(M.fit(c, t) - t) < 3 * 365.25; return c.first != null && c.last != null && t > Math.max(c.first, c.last - 3652) - 730 && t < c.last + 730; };
  // rough: the dot may be badly off on this date
  M.rough = (c, t) => { if (c.rock) return false; const yr = 365.25, far = Math.max(c.first == null ? 0 : c.first - t, c.last == null ? 0 : t - c.last, 0); if (c.born != null) return t > (c.last ?? c.born) + yr; if (c.par) return Math.abs(t - c.tp) > yr; if (c.sig != null && c.sig > 20) return true; return c.gone === 2 ? far > 5 * yr : far > (c.sig == null ? 10 : 60) * yr; };
  M.working = (id, t) => { const c = M.CAMS[id]; return t >= c.from && t <= c.to && !c.gaps.some(g => t > g[0] && t < g[1]); };
  M.magnitude = (c, r, d) => c.m1 == null ? null : c.m1 + 5 * Math.log10(d) + (c.k1 == null ? 10 : c.k1) * Math.log10(r);
  // an asteroid's brightness: how big and dark it is, how far, and how much of its lit side faces us. s: how far the viewer is from the Sun
  M.shine = (c, r, d, s) => { const h = Math.tan(Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - s * s) / (2 * r * d)))) / 2); return c.H + 5 * Math.log10(r * d) - 2.5 * Math.log10((1 - c.G) * Math.exp(-3.33 * h ** .63) + c.G * Math.exp(-1.87 * h ** 1.22)); };
  // everything inside a camera's square, in arcseconds from the Sun: x to the west, y to the north
  M.field = (id, t, half, rocks) => {
    const cam = M.CAMS[id], p = M.place(cam.at, t); if (!p) return null; const f = facing(p), R = (half || cam.half) * 3600, out = { place: p, sun: Math.asin(696000 / 149597870.7 / Math.hypot(...p)) / RAD * 3600, stars: [], planets: [], comets: [], rocks: [] };
    M.moveStars(t);
    for (const s of M.stars) { const q = onSky(f, s.u); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) out.stars.push({ x: q[0], y: q[1], s }); }
    for (const [k] of PLANETS) { if (k === 'Earth' && cam.at === 'GOES-19') continue; const d = sight((u, o) => M.place(k, u, o), p, t), q = d && onSky(f, d); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) out.planets.push({ x: q[0], y: q[1], name: k, dist: Math.hypot(...d) }); }
    const o = [0, 0, 0];
    for (const c of rocks ? [...M.comets, ...M.rocks] : M.comets) {
      if (!M.comet(c, t, o)) continue; const dx = o[0] - p[0], dy = o[1] - p[1], dz = o[2] - p[2], z = dx * f.s[0] + dy * f.s[1] + dz * f.s[2]; if (z < 0 || (dx * f.w[0] + dy * f.w[1] + dz * f.w[2]) ** 2 > (z * .34) ** 2) continue; // quick look first
      const d = sight((u, w) => M.comet(c, u, w), p, t), q = d && onSky(f, d); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) { const D = Math.hypot(...d), r = Math.hypot(...o); (c.rock ? out.rocks : out.comets).push({ x: q[0], y: q[1], c, dist: D, r, mag: c.rock ? M.shine(c, r, D, Math.hypot(...p)) : M.magnitude(c, r, D), rough: M.rough(c, t) }); }
    }
    return out;
  };
  // from arcseconds to picture pixels (first pixel's middle = 0,0; y up), using that picture's own aim
  M.toPixel = (id, fr, x, y) => { const k = 1 + M.pics[id].bend * (x * x + y * y) / 1e8, a = fr.aim, X = x * k, Y = y * k; return [a[0] + a[2] * X - a[3] * Y, a[1] + a[3] * X + a[2] * Y]; };
  return M;
})();
if (typeof window !== 'undefined') window.viewerModel = Model;

{
const $ = id => document.getElementById(id), C = { orbit: '#8fd0ee', guess: '#e79bd0', sun: '#ffd64a', meas: '#ff7a59', ink: '#f4f0e8', dim: '#a39d90', rock: '#a5d977', ai: '#c9a5ff' }, M = Model;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, WHO = Object.fromEntries(M.PLANETS.map(p => [p[0], p[1]]));
let tab = 0, ready = false, t = tdb(Date.now()), chosen = null, centre = 'Sun';
const when = (t, how) => { const m = how === 10 ? 6e5 : 6e4, d = new Date(Math.round(utc(t) / m) * m), s = `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()}`; return how ? s + ', ' + d.toISOString().slice(11, 16) + ' UTC' : s; };
const named = n => M.comets.find(c => c.name === n) || M.rocks.find(c => c.name === n);
const au = d => d < .05 ? `${(d * 149597870.7 / 1e6).toFixed(1)} million km` : `${d.toFixed(d < 1 ? 3 : d < 10 ? 2 : 1)} AU`;
const drawn = window.viewer = { model: M, three: [], camera: [], near: [], get t() { return t; }, get picked() { return chosen ? chosen.name : ''; }, set t(v) { t = v; sync(); redraw(); }, choose: n => choose(named(n)), centre: k => { centre = k; redraw(); } }; // what the last drawing put where; read by the checks

/* ---------- a turnable 3D view on a plain canvas ---------- */
function view(id, scale, yaw, pitch, draw) {
  const cv = $(id), g = cv.getContext('2d'), v = { cv, g, scale, yaw, pitch, w: 0, h: 0, moved: 0, o: [0, 0, 0] }; let m;
  v.set = () => { const a = Math.cos(v.yaw), b = Math.sin(v.yaw), c = Math.cos(v.pitch), s = Math.sin(v.pitch); m = [-b, a, 0, -s * a, -s * b, c, c * a, c * b, s]; }; // right, up, towards you
  v.at = (x, y, z) => { x -= v.o[0]; y -= v.o[1]; z -= v.o[2]; return [v.w / 2 + (m[0] * x + m[1] * y) * v.scale, v.h / 2 - (m[3] * x + m[4] * y + m[5] * z) * v.scale, m[6] * x + m[7] * y + m[8] * z]; };
  v.stars = () => {                              // far away, so only the direction you face moves them
    const f = v.starScale ? v.starScale() : Math.max(v.w, v.h) * .75; M.moveStars(v.when()); g.font = '13px Archivo,sans-serif'; g.textAlign = 'left';
    for (const s of M.stars) {
      if (s.mag > 5.3) continue; const u = s.u, d = -(m[6] * u[0] + m[7] * u[1] + m[8] * u[2]); if (d < .1) continue;
      const x = v.w / 2 + (m[0] * u[0] + m[1] * u[1]) / d * f, y = v.h / 2 - (m[3] * u[0] + m[4] * u[1] + m[5] * u[2]) / d * f; if (x < 0 || y < 0 || x > v.w || y > v.h) continue;
      g.globalAlpha = Math.max(.25, .8 - s.mag * .1); v.dot(x, y, Math.max(.5, 2.1 - s.mag * .33), '#fff'); if (s.name && s.mag < 2.2) { g.globalAlpha = .55; g.fillText(s.name, x + 6, y + 4); }
    }
    g.globalAlpha = 1;
  };
  v.label = (s, x, y, c) => { g.font = '600 14px Archivo,sans-serif'; g.textAlign = 'left'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.strokeText(s, x + 8, y + 5); g.fillStyle = c || C.ink; g.fillText(s, x + 8, y + 5); };
  v.tags = (list, dots) => { // names that keep off each other: right of the dot, else left, below or above; one with no room is left out until you zoom in
    g.font = '600 14px Archivo,sans-serif'; const taken = dots.map(([x, y]) => [x - 5, y - 5, x + 5, y + 5]), gap = (b, X, Y) => Math.hypot(Math.max(b[0] - X, 0, X - b[2]), Math.max(b[1] - Y, 0, Y - b[3])); v.told = []; // and never nearer to another dot than to its own
    for (const { rows, x, y, c, must } of list) { if (x < -20 || y < -20 || x > v.w + 20 || y > v.h + 20) continue; const w = Math.max(...rows.map(s => g.measureText(s).width)), h = rows.length * 17; let first = null;
      for (const [dx, dy] of [[8, -8], [-8 - w, -8], [8, 6], [-8 - w, 6], [8, 9 - h - 8], [-8 - w, 9 - h - 8], [-w / 2, 10], [-w / 2, -10 - h], [8, 26], [-8 - w, 26], [16, -44], [-16 - w, -44], [16, 44], [-16 - w, 44]]) { const b = [x + dx, y + dy, x + dx + w, y + dy + h]; first ||= b; if (b[0] < 2 || b[2] > v.w - 2 || taken.some(q => b[0] < q[2] + 2 && b[2] > q[0] - 2 && b[1] < q[3] && b[3] > q[1]) || dots.some(([X, Y]) => Math.hypot(X - x, Y - y) > 1 && gap(b, X, Y) < Math.min(26, gap(b, x, y)))) continue; first = b; first.ok = true; break; }
      if (!first.ok && !must) continue; taken.push(first); v.told.push([rows.join(' '), ...first.map(Math.round)]); rows.forEach((s, i) => v.label(s, first[0] - 8, first[1] + 8 + i * 17, c)); }
  };
  v.dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  v.path = (pts, c, w, dash) => { g.beginPath(); let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } const q = v.at(...p); pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; } g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]); };
  let want = 0; v.now = () => { want = 0; if (!v.w || !ready) return; v.set(); g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, v.w, v.h); v.stars(); draw(v, g); };
  v.draw = () => { if (!want) want = requestAnimationFrame(v.now); };
  watch(cv, v, (dx, dy) => { v.yaw -= dx * .007; v.pitch = Math.max(-1.57, Math.min(1.57, v.pitch + dy * .007)); v.turned?.(); }, f => { v.scale = Math.min(4e6, Math.max(2, v.scale * f)); });
  return v;
}
function watch(cv, v, drag, zoom) {               // size, one finger, two fingers, wheel, tap
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (!r.width) return; v.dpr = Math.min(2, devicePixelRatio || 1); v.w = r.width; v.h = r.height; cv.width = r.width * v.dpr; cv.height = r.height * v.dpr; v.draw(); }).observe(cv);
  const on = new Map(); let gap = 0;
  cv.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (on.size === 1) v.moved = 0; gap = 0; });
  cv.addEventListener('pointermove', e => {
    const o = on.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; on.set(e.pointerId, [e.clientX, e.clientY]); v.moved += Math.hypot(dx, dy);
    if (on.size === 1) drag(dx, dy); else { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap); gap = d; v.moved = 99; } v.draw();
  });
  const up = e => { if (e.type === 'pointerup' && on.size === 1 && v.moved < 8) { const r = cv.getBoundingClientRect(); v.tap?.(e.clientX - r.left, e.clientY - r.top); } on.delete(e.pointerId); gap = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key], z = { '+': 1.35, '=': 1.35, '-': .74 }[e.key]; if (!k && !z) return; e.preventDefault(); k ? drag(...k) : zoom(z); v.draw(); }); // the same moves without a finger: arrows turn or slide, + and - zoom
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015)); v.draw(); }, { passive: false });
}

/* ---------- view 1: any date ---------- */
const show = { 0: true, 1: true, fam: false, rock: false, ai: false }, p = [0, 0, 0]; let rings = null;
const ringFor = k => { const ch = M.solid[k === 'Earth' ? 'EMB' : k], o = chainOrbit(ch, t), yr = 2 * Math.PI * Math.sqrt((o.q / (1 - o.e)) ** 3 / GM), a = []; for (let i = 0; i <= 120; i++) a.push([...placeOf(o, o.tp + yr * i / 120, p)]); return a; };
function trail(c) {                                // the path the comet follows, drawn from its orbit on this date
  const o = M.orbit(c, t), a = c.e, pts = [], P = o.e < .97 ? Math.PI * Math.sqrt((o.q / (1 - o.e)) ** 3 / GM) : 6000, n = 260;
  for (let i = -n; i <= n; i++) { const u = o.tp + Math.sign(i) * (Math.abs(i) / n) ** 2 * P; if (c.end && u > c.end) break; const q = [...placeOf(o, u, p)]; pts.push(Math.hypot(...q) < 60 ? q : null); } return pts;
}
/* ---------- dots an AI flagged: unexplained, never drawn as known comets ----------
   Placed only where two cameras measured the distance. Otherwise just the line of sight, because one camera gives a direction and nothing more. */
const AI = 'Flagged by AI, not confirmed as a comet'; let dots = [], dot = null;
const mid = (L, t) => { let i = 0; while (i < L.length - 2 && L[i + 1][0] < t) i++; const a = L[i], b = L[i + 1], w = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a.slice(1).map((x, j) => x + w * (b[j + 1] - x)); };
const seenAt = (d, t) => t > d.t0 - .011 && t < d.t1 + .011, off = (s, u, D) => s.map((x, i) => x + D * u[i]);
function dotAt(d, t) { const s = M.place('SWFO-L1', t); if (!s) return null; const u = mid(d.u, t); return { s: [...s], u, at: d.D ? off(s, u, d.D) : null }; }
const nearest = (s, u) => -(s[0] * u[0] + s[1] * u[1] + s[2] * u[2]); // how far along the line it passes closest to the Sun
function aiDots(v, g, names, spots) {
  v.dots = []; const ring = (q, r, w) => { g.strokeStyle = C.ai; g.lineWidth = w; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); };
  if (show.ai) for (const d of dots) { if (d === dot || !d.D) continue; const q = v.at(...dotAt(d, d.tm).at); if (q[0] < -5 || q[1] < -5 || q[0] > v.w + 5 || q[1] > v.h + 5) continue; ring(q, 4, 1.6); spots.push(q); v.dots.push([q[0], q[1], d]); names.push({ rows: [d.title], x: q[0], y: q[1], c: C.ai, o: 4 }); }
  if (!dot || !seenAt(dot, t)) return; const d = dot, o = dotAt(d, t); if (!o) return;
  if (!d.D) { const m = nearest(o.s, o.u), a = off(o.s, o.u, m - .5), b = off(o.s, o.u, m + .5), q = v.at(...off(o.s, o.u, m)); v.path([o.s, a], C.ai, 1.2, [2, 7]); v.path([a, b], C.ai, 2, [9, 7]); v.path([b, off(o.s, o.u, 3)], C.ai, 1.2, [2, 7]); names.push({ rows: [d.title + ' dot', 'Somewhere on this line'], x: q[0], y: q[1], c: C.ai, must: true, o: 0 }); drawn.dot = { line: true, x: q[0], y: q[1] }; return; }
  const G = M.place('GOES-19', t); v.path([o.s, o.at], C.ai, 1, null); if (G) v.path([G, o.at], C.ai, 1, null);
  g.globalAlpha = .45; v.path([off(o.s, o.u, d.lo), off(o.s, o.u, d.hi)], C.ai, 9, null); g.globalAlpha = 1;
  if (d.fit) v.path(d.fit, '#fff', 1.2, [3, 5]);
  const q = v.at(...o.at); v.dot(q[0], q[1], 4, '#fff'); ring(q, 9, 2.2); spots.push(q); names.push({ rows: [d.title + ' dot', 'Flagged by AI'], x: q[0], y: q[1], c: C.ai, must: true, o: 0 }); drawn.dot = { x: q[0], y: q[1] };
}
const SAW = { clear: 'clear', weak: 'weak', blank: 'no clear sign', none: 'took no photos in those hours', cant: 'can’t tell', no: 'not checked' };
const cameras = d => d.goes === 'clear' && d.soho === 'clear' ? 'Clear in 3 cameras' : d.goes === 'clear' ? 'Clear in 2 cameras' : d.goes === 'weak' ? 'Clear in 1 camera, weak in 1' : 'Clear in 1 camera';
function aboutDot(d) {
  const L = [AI + '.', `${cameras(d)}. SOLAR-1: clear. GOES-19: ${SAW[d.goes]}. SOHO C3: ${SAW[d.soho]}.`], o = dotAt(d, d.tm);
  if (d.D) { const r = Math.hypot(...o.at); L.push(`About ${d.D.toFixed(2)} AU from SOLAR-1, between ${d.lo.toFixed(2)} and ${d.hi.toFixed(2)}. That is about ${r.toFixed(2)} AU from the Sun. The thick bar shows the range.`, 'Measured from how far it shifts against the stars between the two cameras. So it is not a star and not something close to Earth. That does not make it a comet.');
    L.push(d.fit ? `The white dashed curve is the usual path of comets that graze the Sun, fitted to this dot. It is only a guess. It would put the dot at ${d.fitD.toFixed(2)} AU, and ${d.D.toFixed(2)} was measured.` : 'No path is drawn, because no known comet family’s path fits it well.'); }
  else L.push(d.goes === 'weak' ? 'GOES-19 shows it too weakly to measure a distance. So only its direction is drawn, and it could be anywhere on the dashed line.' : 'One camera gives a direction, not a distance. So it could be anywhere on the dashed line, near or far.');
  if (!seenAt(d, t)) L.push('It is drawn only for the hours it was photographed.'); return L;
}
function chooseDot(d) { dot = d || null; if (d) { chosen = null; if (centre === 'comet') setCentre('Sun'); if (!seenAt(d, t)) { stop(0); t = clamp(d.tm); sync(); } } strip(); redraw(); }
function faceDot(d) { // close to the Sun, turned so the line of sight runs across the picture and the range can be seen
  const o = dotAt(d, d.tm); if (!o) return; const m = d.D || nearest(o.s, o.u), a = off(o.s, o.u, m), r = Math.max(.05, Math.hypot(...a)); setCentre('Sun'); all.yaw = Math.atan2(o.u[1], o.u[0]) + 1.25; all.pitch = .75; all.scale = Math.min(all.w || 360, all.h || 360) * .36 / r;
}
const diamond = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.lineTo(x, y - r); };
const all = view('sky', 62, -1.1, .55, (v, g) => {
  const list = drawn.three = [], E = M.place('Earth', t), put = (kind, name, x, y) => list.push({ kind, name, x, y }), pos = {};
  for (const k of [...M.PLANETS.map(p => p[0]), ...M.CRAFT]) pos[k] = k === 'Earth' ? E : M.place(k, t);
  v.o = centre === 'comet' && chosen ? M.comet(chosen, t) || [0, 0, 0] : centre === 'Earth' ? E : [0, 0, 0];
  if (!rings || Math.abs(rings.t - t) > 400) { rings = { t }; for (const [k] of M.PLANETS) rings[k] = ringFor(k); }
  for (const [k, , a] of M.PLANETS) if (a * v.scale > 9) v.path(rings[k], k === 'Earth' ? '#8a8578' : '#45424a', 1);
  let near = 0, sure = 0; v.hit = [];
  for (const c of M.comets) {
    if (!show[c.par] || (show.fam && !c.fam) || !M.comet(c, t, p)) continue; const r = Math.hypot(...p), ro = M.rough(c, t); if (r < 5.2) { near++; if (!ro) sure++; }
    const [x, y] = v.at(...p); if (x < -5 || y < -5 || x > v.w + 5 || y > v.h + 5) continue;
    v.hit.push([x, y, c, ro]); put('comet', c.name, x, y); const s = ro ? 1.3 : 2; g.globalAlpha = ro ? .38 : 1;
    if (c.par) { g.strokeStyle = C.guess; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); } else v.dot(x, y, s, C.orbit);
  }
  g.globalAlpha = 1;
  if (show.rock) for (const c of M.rocks) { if (!M.comet(c, t, p)) continue; const [x, y] = v.at(...p); if (x < -5 || y < -5 || x > v.w + 5 || y > v.h + 5) continue; v.hit.push([x, y, c, false]); put('asteroid', c.name, x, y); diamond(g, x, y, 4); g.fillStyle = C.rock; g.fill(); }
  const s = v.at(0, 0, 0); put('Sun', 'Sun', s[0], s[1]); v.dot(s[0], s[1], Math.max(6, v.scale * .00465), C.sun);
  const eq = v.at(...E), names = [], spots = [s];
  for (const [k, col, a] of M.PLANETS) { const q = v.at(...pos[k]); put('planet', k, q[0], q[1]); if (k !== 'Earth' && a * v.scale < 7) continue; v.dot(q[0], q[1], k === 'Earth' ? 5 : 3.5, col); spots.push(q); if (k === 'Earth' || v.scale * a > 40) names.push({ rows: [k], x: q[0], y: q[1], c: k === 'Earth' ? C.ink : col, must: k === 'Earth', o: k === 'Earth' ? 1 : 4 }); }
  const riders = [];
  for (const k of M.CRAFT) { if (!pos[k]) continue; const q = v.at(...pos[k]); put('craft', k, q[0], q[1]); if (Math.hypot(q[0] - eq[0], q[1] - eq[1]) < 26) { riders.push(k); continue; } g.fillStyle = C.meas; g.fillRect(q[0] - 3.5, q[1] - 3.5, 7, 7); spots.push(q); names.push({ rows: [k], x: q[0], y: q[1], c: C.meas, o: 2 }); }
  if (riders.length) { g.font = '600 14px Archivo,sans-serif'; const rows = ['with ' + riders[0]]; for (const k of riders.slice(1)) { const i = rows.length - 1, more = rows[i] + ', ' + k; if (eq[0] + 14 + g.measureText(more).width > v.w && eq[0] < v.w) { rows[i] += ','; rows.push(k); } else rows[i] = more; } names.push({ rows, x: eq[0], y: eq[1], c: C.meas, o: 3 }); }
  if (chosen && chosen.ch.length) { const c = chosen, h = M.comet(c, t); v.path(trail(c), C.sun, 1.6); if (h) { const q = v.at(...h); g.strokeStyle = C.sun; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.stroke(); spots.push(q); names.push({ rows: [c.name], x: q[0], y: q[1], c: C.sun, must: true, o: 0 }); put('chosen', c.name, q[0], q[1]); } }
  aiDots(v, g, names, spots);
  v.tags(names.sort((a, b) => a.o - b.o), spots); drawn.told = v.told;
  $('date0').textContent = (today() ? 'Today, ' : '') + when(t, 1); $('count0').textContent = `${near} comets inside Jupiter’s orbit, ${sure} well placed` + (show.rock ? `, and ${M.rocks.length} known asteroids` : '') + (show.ai ? `. ${dots.filter(d => d.D).length} dots flagged by AI, each at its own time` : ''); facts();
});
all.when = () => t;
all.tap = (x, y) => { let b = null, m = 22; for (const o of all.dots || []) { const d = Math.hypot(o[0] - x, o[1] - y); if (d < m) { m = d; b = o[2]; } } if (b) { chooseDot(b); return; } for (const o of all.hit || []) { const d = Math.hypot(o[0] - x, o[1] - y) + (o[3] ? 6 : 0); if (d < m) { m = d; b = o[2]; } } choose(b); };

/* ---------- what we know about the chosen comet ---------- */
const aboutRock = (c, t) => {
  const o = M.pass(c, t), h = M.comet(c, t), e = M.place('Earth', t), d = Math.hypot(h[0] - e[0], h[1] - e[1], h[2] - e[2]), r = Math.hypot(...h), km = d < .0067 ? `${(+(d * 149597870.7).toPrecision(2)).toLocaleString('en-CA')} km` : au(d), k = M.speed(c, t) * 149597870.7 / 86400;
  const L = [`An asteroid, not a comet. ${o.far ? `Closest to the Sun around ${new Date(utc(o.t)).getUTCFullYear()}, roughly ${o.q.toPrecision(2)} AU from it.` : `Closest to the Sun on ${when(o.t)}, ${au(o.q)} from it.`}`, `On this date: ${au(r)} from the Sun, ${km} from Earth’s centre, moving ${k < 10 ? k.toFixed(1) : String(+k.toPrecision(2))} km/s around the Sun.`];
  L.push(`JPL rates how well its orbit is known ${c.code} on a scale from 0, the best, to 9.`);
  if (t > c.last + 365) L.push(`Last sighting used: ${new Date(utc(c.last)).getUTCFullYear()}. After that the place is worked out, not watched.`); else if (t < c.first - 365) L.push(`First sighting used: ${new Date(utc(c.first)).getUTCFullYear()}. Before that the place is worked out, not watched.`);
  if (c.name === '2024 YR4' && t > 13588) L.push('It passes close to Earth and the Moon in December 2032, so its place after that is much less sure.');
  if (c.name === '99942 Apophis' && t > 12240) L.push('Earth bends its path on April 13, 2029, so its place after that is less sure.');
  return L;
};
const about = (c, t) => {
  if (c.rock) return aboutRock(c, t);
  if (!c.ch.length) return [`${c.name} was farther than 60 AU from the Sun for all of 1980 to 2040, so it isn’t drawn.`];
  const o = M.pass(c, t), h = M.comet(c, t), L = [];
  const dist = o.q < .05 ? `${(o.q * 149597870.7 / 695700).toFixed(1)} Sun radii from the Sun’s centre` : au(o.q) + ' from the Sun';
  if (c.gone === 3) L.push('It was circling Jupiter, not going around the Sun on its own.'); else if (c.born != null && o.t < c.born - 400) L.push('A broken-off piece.'); else if (c.end && o.t > c.end + .5) L.push('It was gone before its next pass by the Sun.'); else if (o.far) L.push(`Closest to the Sun ${o.t < -720000 ? 'long ago' : `around ${1996 + Math.floor((o.t - 83.5) / 365.25)}`}, roughly ${o.q.toPrecision(2)} AU from the Sun.`); else L.push(`Closest to the Sun ${o.q < 2 ? (o.q < .05 ? 'on ' + when(o.t, 10).replace(', ', ', about ') : 'on ' + when(o.t)) : 'in ' + when(o.t).replace(/^\d+ /, '')}, ${dist}.`);
  if (h) { const e = M.place('Earth', t), v = M.speed(c, t); L.push(`On this date: ${au(Math.hypot(...h))} from the Sun, ${au(Math.hypot(h[0] - e[0], h[1] - e[1], h[2] - e[2]))} from Earth${c.gone === 3 && t > c.end - 30 ? '' : `, moving ${(k => k < 10 ? k.toFixed(1) : String(+k.toPrecision(2)))(v * 149597870.7 / 86400)} km/s`}.`); }
  else if (c.end && t > c.end) L.push(c.gone === 1 ? 'Not drawn after its closest pass: sungrazers this small don’t come back out.' : c.gone === 3 ? 'Not drawn after this: it hit Jupiter in July 1994.' : 'Not drawn after this: it broke up.');
  else if (c.born != null && t < c.born) L.push(`Not drawn before ${when(c.born)}, when this piece was first told apart.`); else if (c.gone === 3) L.push('Not drawn before July 1992, when it broke apart close to Jupiter.');
  else L.push('It is farther than 60 AU out on this date, or outside the dates JPL gives.');
  const fit = M.fit(c, t), newest = fit == null || fit === c.fits[c.fits.length - 1];
  if (c.gone === 3) { if (h) L.push('JPL gives no error figure for it here.'); }
  else if (h && !c.par && !M.watched(c, t)) L.push(fit != null ? 'This date is years away from the one that orbit is set for, so we can’t say how far off the dot may be.' : 'This date is not near the latest sightings behind its orbit, so we can’t say how far off the dot may be.');
  else if (h && c.sig != null && newest) { const off = c.sig * M.speed(c, t) * 149597870.7; L.push(`JPL’s own timing error could move the dot by ${off < 1000 ? 'less than 1,000' : 'about ' + (+off.toPrecision(2)).toLocaleString('en-CA')} km here.`); } else if (h) L.push('JPL gives no error figure for it here.');
  if (c.par) L.push('Its orbit shape is assumed (a parabola), because it was watched too briefly to measure.');
  if (fit != null) L.push(`This page uses ${c.fits.length} of JPL’s orbits for it. This date uses the one set for ${new Date(utc(fit)).getUTCFullYear()}.`); else if (c.last != null && t > c.last + 365) L.push(`Last sighting used: ${new Date(utc(c.last)).getUTCFullYear()}. After that the place is worked out, not watched.`); else if (c.first != null && t < c.first - 365) L.push(`First sighting used: ${new Date(utc(c.first)).getUTCFullYear()}. Before that the place is worked out, not watched.`);
  if (c.gone === 2) L.push('Listed as lost or gone.'); if (cobs.index) L.push(cobsHas(c) ? `COBS has ${readings(cobsHas(c)[1])} for it.` : 'COBS has no brightness readings for it since 1980.'); return L;
};
function facts() { const c = chosen; $('dtools').hidden = !dot; if (dot) { for (const id of ['pick0', 'pick1']) { const e = $(id), part = (tag, s) => { const x = document.createElement(tag); x.textContent = s; e.append(x); }; e.replaceChildren(); part('strong', dot.title + ' dot'); aboutDot(dot).forEach(s => part('p', s)); } $('dtime').hidden = seenAt(dot, t); $('dover').hidden = dot.goes === 'none'; $('tools').hidden = true; strip(); return; } for (const id of ['pick0', 'pick1']) { const e = $(id); e.replaceChildren(); if (!c) { e.textContent = id === 'pick0' ? 'Tap a dot to see which comet it is.' : 'Tap a comet ring to see which one it is.'; continue; } const part = (tag, s, k) => { const x = document.createElement(tag); x.textContent = s; if (k) x.className = k; e.append(x); }; part('strong', c.name); part('span', '. ', 'vh'); about(c, t).forEach((s, i, a) => part('p', s + (i < a.length - 1 ? ' ' : ''))); } $('tools').hidden = !c || !c.ch.length; strip(); }
const strip = () => { $('picked').hidden = !chosen && !dot; $('pname').textContent = chosen ? chosen.name : dot ? `${dot.title} dot` : ''; bright(); }; // the pick's name on the picture, and the door to its facts
function choose(c) { chosen = c || null; dot = null; if (c && c.rock && !show.rock) { show.rock = true; marks(); } if (!c && centre === 'comet') setCentre('Sun'); strip(); redraw(); }
const setCentre = k => { centre = k; document.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === k)); };
document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { setCentre(b.dataset.o); all.draw(); });
$('ddrop').onclick = () => chooseDot(null); $('dtime').onclick = () => { stop(0); t = clamp(dot.tm); sync(); redraw(); }; $('dphotos').onclick = () => tell({ type: 'dot', key: dot.key, go: 'photos' }); $('dover').onclick = () => tell({ type: 'dot', key: dot.key, go: 'overlay' });
$('drop').onclick = () => { note(''); choose(null); };
$('pass').onclick = () => { const o = M.pass(chosen, t); stop(0); t = clamp(Math.max(chosen.born ?? -1e9, chosen.end ? Math.min(chosen.end, o.t) : o.t)); sync(); redraw(); };
$('through').onclick = () => { const id = ['c3', 'c1', 'cor2', 'cor2b', 'c2'].find(id => { if (!M.working(id, t)) return false; const f = M.field(id, t, 0, chosen.rock); return f && [...f.comets, ...f.rocks].some(q => q.c === chosen); }); if (id) { cam = id; look.pan = [0, 0]; look.zoom = 1; note(''); open(1); } else note('No camera here could see it on this date. Try its closest pass.'); };
const note = s => { $('say').textContent = s; };
const SHOW = [['k0', 0], ['k1', 1], ['k2', 'fam'], ['k3', 'rock'], ['m4', 'rock'], ['k4', 'ai']], marks = () => SHOW.forEach(([id, k]) => $(id).setAttribute('aria-pressed', show[k]));
for (const [id, k] of SHOW) $(id).onclick = () => { show[k] = !show[k]; if (!show.rock && chosen?.rock) choose(null); marks(); redraw(); };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’ʻ`]/g, '');
$('find').oninput = e => {
  const q = plain(e.target.value.trim()), box = $('hits'); box.replaceChildren(); box.hidden = q.length < 2; if (q.length < 2) return;
  const f = [...M.comets, ...M.rocks].filter(c => plain(c.name).includes(q)).sort((a, b) => a.fam - b.fam || a.name.length - b.name.length).slice(0, 8);
  if (!f.length) box.textContent = 'No comet or asteroid by that name on the list.';
  for (const c of f) { const b = document.createElement('button'), o = c.ch.length ? M.pass(c, Math.max(t, c.born ?? t)).t : c.tp; b.textContent = c.rock ? `${c.name}, asteroid` : `${c.name}, ${o < -720000 ? 'ancient' : new Date(utc(o)).getUTCFullYear()}`; b.onclick = () => { box.hidden = true; $('find').value = ''; typing(false); $('find').blur?.(); if (c.ch.length && !M.comet(c, t)) { stop(0); t = clamp(c.end ? c.end - .5 : Math.max(o, c.born ?? o)); sync(); } choose(c); }; box.append(b); }
};

/* ---------- view 2: through a camera ---------- */
let cam = 'c3'; const look = { zoom: 1, pan: [0, 0], w: 0, h: 0, moved: 0 }, on = { stars: true, comets: true, planets: true, pic: true }, img = {};
const frameNow = () => { const P = M.pics[cam]; if (!P || !on.pic) return null; let b = null; for (const f of P.frames) if (Math.abs(f.t - t) < 6 / 1440 && (!b || Math.abs(f.t - t) < Math.abs(b.t - t))) b = f; return b; };
{
  const cv = $('cam'), g = cv.getContext('2d'); let want = 0;
  look.now = () => {
    want = 0; if (!look.w || !ready || tab !== 1) return; const K = M.CAMS[cam], W = look.w, H = look.h, live = M.working(cam, t), P = M.pics[cam], fr = frameNow(), tt = fr ? fr.t : t, sc = Math.min(W, H) / K.half * look.zoom, reach = Math.max(W / sc + Math.abs(look.pan[0]) / 3600, H / sc + Math.abs(look.pan[1]) / 3600), F = live || fr ? M.field(cam, tt, Math.min(17, Math.max(K.half * 1.45, reach * 1.05)), show.rock) : null, list = drawn.camera = [];
    g.setTransform(look.dpr, 0, 0, look.dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const px = Math.min(W, H) / 2 / (K.half * 3600) * look.zoom, bend = fr ? P.bend : 0, cx = W / 2 - look.pan[0] * px, cy = H / 2 + look.pan[1] * px, at = (x, y) => { const k = 1 + bend * (x * x + y * y) / 1e8; return [cx + x * k * px, cy - y * k * px]; }; // north up, west to the right
    if (fr) {
      if (!img[fr.file]) { const i = img[fr.file] = new Image(); i.onload = look.draw; packed(fr.file).then(u => { i.src = u; }).catch(e => { console.error(e); delete img[fr.file]; }); }
      const a = fr.aim, s = px / Math.hypot(a[2], a[3]); g.save(); g.translate(cx, cy); g.rotate(Math.atan2(a[3], a[2])); g.scale(s, s); g.imageSmoothingEnabled = look.zoom < 4; if (img[fr.file].complete && img[fr.file].naturalWidth) g.drawImage(img[fr.file], -.5 - a[0], a[1] - P.h + .5, P.w, P.h); g.restore();
    }
    const ring = (x, y, r, c, w) => { g.strokeStyle = '#000'; g.lineWidth = w + 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, text = (s, x, y, c, b) => { g.font = (b ? '600 ' : '') + '13px Archivo,sans-serif'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
    if (F) {
      if (!fr) { g.fillStyle = '#26242b'; g.beginPath(); g.arc(cx, cy, K.block * 3600 * px, 0, 7); g.fill(); } g.strokeStyle = '#ffd64a'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, Math.max(1.5, F.sun * px), 0, 7); g.stroke(); list.push({ kind: 'Sun', name: 'Sun', x: cx, y: cy });
      if (!fr) { g.strokeStyle = '#4a4650'; g.setLineDash([3, 5]); g.beginPath(); g.arc(cx, cy, K.half * 3600 * px, 0, 7); g.stroke(); g.setLineDash([]); }
      if (on.stars) for (const q of F.stars) { const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const m = q.s.mag; list.push({ kind: 'star', name: q.s.name, x, y, sx: q.x, sy: q.y }); if (fr) { if (m < 6.3 + Math.log2(look.zoom)) ring(x, y, 6, '#fff', 1); } else { g.globalAlpha = Math.max(.35, 1 - m * .08); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, Math.max(.6, 3.2 - m * .38), 0, 7); g.fill(); g.globalAlpha = 1; } if (q.s.name && m < 4.6 + Math.log2(look.zoom)) text(q.s.name, x + 9, y + 4, '#dad5ca'); }
      if (on.planets) for (const q of F.planets) { const [x, y] = at(q.x, q.y); list.push({ kind: 'planet', name: q.name, x, y, sx: q.x, sy: q.y }); fr ? ring(x, y, 9, WHO[q.name], 2) : (g.fillStyle = WHO[q.name], g.beginPath(), g.arc(x, y, 4.5, 0, 7), g.fill()); text(q.name, x + 12, y + 4, WHO[q.name], 1); }
      look.hit = []; if (on.comets) for (const q of F.comets) { if (!show[q.c.par] || (show.fam && !q.c.fam)) continue; const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const me = q.c === chosen, col = me ? C.sun : q.c.par ? C.guess : C.orbit, big = me || (fr && fr.note.includes(q.c.name.split(' (')[0])) || (q.mag != null && q.mag < 9 && !q.rough); look.hit.push([x, y, q.c]); list.push({ kind: 'comet', name: q.c.name, x, y, sx: q.x, sy: q.y }); g.globalAlpha = big ? 1 : q.rough ? .35 : .75; ring(x, y, big ? 9 : 4, col, big ? 2.2 : 1.3); g.globalAlpha = 1; if (big) text(q.c.name, x + 13, y - 7, col, 1); }
      for (const q of F.rocks) { const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const me = q.c === chosen, col = me ? C.sun : C.rock, r = me ? 10 : 7; look.hit.push([x, y, q.c]); list.push({ kind: 'asteroid', name: q.c.name, x, y, sx: q.x, sy: q.y }); diamond(g, x, y, r); g.strokeStyle = '#000'; g.lineWidth = 4; g.stroke(); g.strokeStyle = col; g.lineWidth = me ? 2.2 : 1.5; g.stroke(); if (me || q.mag < 9) text(q.c.name, x + 13, y - 7, col, 1); }
    }
    $('date1').textContent = when(tt, 1); $('count1').textContent = `${K.name}. North is up, west is right.`;
    const B = F && F.comets.filter(q => Math.hypot(q.x, q.y) < K.half * 3600 && show[q.c.par]).sort((a, b) => (a.mag ?? 99) - (b.mag ?? 99));
    $('cap1').textContent = !F ? `${K.at} has no camera view on this date. ${K.name} is covered here from ${when(K.from)} to ${when(K.to)}${K.gaps.length ? ', with a break when the craft was out of touch' : ''}.` : (fr ? `Real picture. Its aim was set with some stars, then tested on ${fr.held} others: ${fr.within} sit within 4 camera pixels of their marks, typically ${fr.miss.toFixed(1)}. Counting all ${fr.all[0]} stars we could test, ${fr.all[1]} do. ` + (fr.ok ? '' : fr.held < 10 ? 'That is too few stars for a fair test, so treat the marks with care. ' : 'Our pass mark is 90% on both counts, so treat the marks with care. ') + (fr.note ? fr.note + '. ' : '') : 'This is worked out, not a photo. ') + (cam === 'c1' && tt > 11429.7 ? 'NASA lists no places for GOES-19 this late, so its place is our estimate. ' : '') + (fr && cam === 'cor2' && tt > M.mapsComet.end ? 'Comet MAPS has no mark here, because it had broken up by then. ' : '') + `${B.length} listed comets are inside the ring${B.length ? ', most too faint to see' : ''}.` + (show.rock ? ` So are ${F.rocks.filter(q => Math.hypot(q.x, q.y) < K.half * 3600).length} of the ${M.rocks.length} asteroids.` : '');
    facts();
  };
  look.draw = () => { if (!want) want = requestAnimationFrame(look.now); };
  watch(cv, look, (dx, dy) => { const px = Math.min(look.w, look.h) / 2 / (M.CAMS[cam].half * 3600) * look.zoom; look.pan[0] -= dx / px; look.pan[1] += dy / px; }, f => { look.zoom = Math.min(60, Math.max(.7, look.zoom * f)); });
  look.tap = (x, y) => { let b = null, m = 22; for (const o of look.hit || []) { const d = Math.hypot(o[0] - x, o[1] - y); if (d < m) { m = d; b = o[2]; } } choose(b); };
}
function cams() { onSlider(); for (const b of document.querySelectorAll('#cams button')) b.setAttribute('aria-pressed', b.dataset.c === cam); const P = M.pics[cam], s = $('pics'); s.replaceChildren(); s.disabled = !P; const o = (v, x) => { const e = document.createElement('option'); e.value = v; e.textContent = x; s.append(e); }; o('', P ? `${P.frames.length} real pictures, pick a date` : 'No real pictures for this camera yet'); P?.frames.forEach((f, i) => o(i, when(f.t, 1) + (f.note ? ', ' + f.note.replace(/\.$/, '') : '') + (f.ok ? '' : ', aim under pass mark'))); $('prev').disabled = $('next').disabled = !P; }
const goPic = f => { if (!f) return; stop(0); on.pic = true; $('m3').setAttribute('aria-pressed', true); t = f.t; sync(); look.draw(); };
$('pics').onchange = e => { if (e.target.value !== '') goPic(M.pics[cam].frames[+e.target.value]); };
$('prev').onclick = () => goPic(M.pics[cam]?.frames.filter(f => f.t < t - .004).pop()); $('next').onclick = () => goPic(M.pics[cam]?.frames.find(f => f.t > t + .004));
$('cams').onclick = e => { const b = e.target.closest('button'); if (!b) return; cam = b.dataset.c; look.pan = [0, 0]; look.zoom = 1; cams(); look.draw(); };
['comets', 'stars', 'planets', 'pic'].forEach((k, i) => $('m' + i).onclick = () => { on[k] = !on[k]; $('m' + i).setAttribute('aria-pressed', on[k]); look.draw(); });
$('onit').onclick = () => { if (!chosen) return note1('Pick a comet or asteroid first.'); const fr = frameNow(), F = M.field(cam, fr ? fr.t : t, M.CAMS[cam].half * 1.45, chosen.rock), q = F && [...F.comets, ...F.rocks].find(q => q.c === chosen); if (!q) return note1('It is outside this camera’s picture.'); const k = fr ? 1 + M.pics[cam].bend * (q.x * q.x + q.y * q.y) / 1e8 : 1; look.pan = [q.x * k, q.y * k]; look.zoom = 6; look.draw(); };
$('whole').onclick = () => { look.pan = [0, 0]; look.zoom = 1; look.draw(); };
const note1 = s => { $('cap1').textContent = s; };

/* ---------- view 3: MAPS falling at the Sun, in Sun radii ---------- */
let t1 = +$('time1').value + 10000; const AU = 149597870.7 / 695700, on1 = [true, true, true], BREAK = 11134.845; let from = ''; const SIDE = -.5; // broke up shortly after 08:15 UTC, April 4; SIDE looks across the comet's path
const rad = q => q.map(x => x * AU), camAt = (k, t) => rad(M.place(k, t));
const near = view('near', 6.2, SIDE, .3, (v, g) => {
  if (from) { const c = camAt(from, t1); v.yaw = Math.atan2(c[1], c[0]); v.pitch = Math.atan2(c[2], Math.hypot(c[0], c[1])); v.set(); }
  const line = (f, a, b) => { const r = []; for (let i = 0; i <= 160; i++) r.push(rad(f(a + (b - a) * i / 160))); return r; }, real = u => chainPlace(M.mapsComet.ch, u, [0, 0, 0]), guess = u => placeOf(M.famOrbit, u, [0, 0, 0]);
  if (on1[2]) v.path(line(guess, 11132.6, 11134.98), C.guess, 2, [7, 6]); if (on1[0]) v.path(line(real, 11132.6, BREAK), C.orbit, 2);
  const now = rad(real(t1)), z = Math.hypot(...now), list = drawn.near = [];
  for (const k of ['GOES-19', 'STEREO-A']) if (k !== from) { const c = camAt(k, t1), d = c.map((x, i) => x - now[i]), L = Math.hypot(...d), e = d.map((x, i) => now[i] + x / L * 45); v.path([now, e], '#77727f', 1, [2, 4]); const q = v.at(...e); v.label('to ' + k, Math.min(v.w - 110, Math.max(4, q[0])), Math.min(v.h - 60, Math.max(70, q[1])), '#aaa5b0'); } // lines of sight, cut off near the picture edge
  if (on1[1]) for (const m of M.maps.tri) { const q = v.at(m[1], m[2], m[3]); g.globalAlpha = Math.abs(m[0] - t1) < .02 ? 1 : .75; v.dot(q[0], q[1], Math.abs(m[0] - t1) < .012 ? 5.5 : 2.6, C.meas); } g.globalAlpha = 1;
  const s = v.at(0, 0, 0); v.dot(s[0], s[1], Math.max(2, v.scale), C.sun);
  if (on1[2]) { const q = v.at(...rad(guess(t1))); g.strokeStyle = C.guess; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.stroke(); }
  const q = v.at(...now); g.strokeStyle = C.orbit; g.lineWidth = 2.5; g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.stroke(); v.label('MAPS', q[0] + 5, q[1], C.orbit); list.push({ kind: 'comet', name: 'MAPS', x: q[0], y: q[1] }, { kind: 'Sun', name: 'Sun', x: s[0], y: s[1] });
  let best = null; for (const m of M.maps.tri) if (!best || Math.abs(m[0] - t1) < Math.abs(best[0] - t1)) best = m; const f = rad(guess(t1)), off = Math.hypot(...f.map((x, i) => x - now[i]));
  $('date2').textContent = when(t1, 1); $('count2').innerHTML = `${z.toFixed(1)} Sun radii from the Sun’s centre<br>` + (best && Math.abs(best[0] - t1) < .03 ? `Two cameras are off by ${best[4].toFixed(2)}<br>` : `No two-camera point at this time<br>`) + `Family guess is off by ${off.toFixed(1)}`;
});
near.when = () => t1; near.turned = () => { if (from) { from = ''; mark(); } };
near.starScale = () => from ? near.scale * Math.hypot(...camAt(from, t1)) : Math.max(near.w, near.h) * .75; // from a camera, stars and comet share one scale
const mark = () => document.querySelectorAll('#stand button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === from));
$('stand').onclick = e => { const b = e.target.closest('button'); if (!b) return; from = b.dataset.c; if (!from) { near.yaw = SIDE; near.pitch = .3; } mark(); near.draw(); }; mark();
$('time1').oninput = e => { t1 = +e.target.value + 10000; near.draw(); };
[0, 1, 2].forEach(i => $('n' + i).onclick = () => { on1[i] = !on1[i]; $('n' + i).setAttribute('aria-pressed', on1[i]); near.draw(); });

/* ---------- the clock, playing, tabs, loading ---------- */
const clamp = x => Math.max(M.T0, Math.min(M.T1, x));
const today = () => new Date(utc(t)).toDateString() === new Date().toDateString();
function sync() { $('now0').hidden = today(); const d = new Date(Math.round(utc(t) / 6e4) * 6e4).toISOString(); $('day').value = d.slice(0, 10); $('hour').value = d.slice(11, 16); onSlider(); }
/* The slider holds only days with something to show: every day in the wide view, and in a camera's view the days that camera has worked, up to today. Any other date can still be typed. */
const spansOf = {}, spans = () => {
  if (tab !== 1) return [[M.T0, M.T1]]; if (spansOf[cam]) return spansOf[cam]; const K = M.CAMS[cam]; let a = K.from, b = Math.min(K.to, tdb(Date.now()));
  while (a < b && !M.place(K.at, a)) a += .25; while (b > a && !M.place(K.at, b)) b -= .25; // no path for the craft yet, or no longer
  const L = []; for (const [g, h] of K.gaps) { L.push([a, g]); a = h; } L.push([a, b]); return spansOf[cam] = L;
};
const dayOf = x => Math.floor(x - M.T0), size = ([a, b]) => dayOf(b) - dayOf(a) + 1;
function onSlider() { const L = spans(), s = $('time0'), y = x => new Date(utc(x)).getUTCFullYear(); let n = 0, v = null; for (const q of L) { if (v === null && t <= q[1]) v = n + Math.max(0, dayOf(t) - dayOf(q[0])); n += size(q); } s.max = n - 1; s.value = v ?? n - 1; s.setAttribute('aria-label', `Date, ${y(L[0][0])} to ${y(L[L.length - 1][1])}`); }
const fromSlider = (v, f) => { const L = spans(); let q = L[0]; for (q of L) { if (v < size(q)) break; v -= size(q); } return Math.max(q[0], Math.min(q[1], M.T0 + dayOf(q[0]) + v + f)); };
const onward = x => { for (const [a, b] of spans()) if (x <= b) return Math.max(a, x); return spans()[0][0]; }; // while playing: over a gap, and from the end back to the start
const redraw = () => { [all.draw, look.draw, near.draw][tab](); };
const typed = () => { const ms = Date.parse($('day').value + 'T' + ($('hour').value || '00:00') + 'Z'); if (isNaN(ms)) return; stop(0); t = clamp(tdb(ms)); onSlider(); note(''); redraw(); };
$('day').onchange = $('hour').onchange = typed; $('time0').oninput = e => { const f = (t - M.T0) % 1; t = clamp(fromSlider(+e.target.value, f)); const v = e.target.value; sync(); e.target.value = v; note(''); redraw(); };
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { t = clamp(t + +b.dataset.s); sync(); redraw(); }); $('today').onclick = $('now0').onclick = () => { stop(0); t = clamp(tdb(Date.now())); sync(); redraw(); };
const run = [0, 0], stop = i => { cancelAnimationFrame(run[i]); run[i] = 0; $('word' + i).textContent = 'Play'; $('play' + i).setAttribute('aria-pressed', false); };
[0, 1].forEach(i => $('play' + i).onclick = () => {
  if (run[i]) return stop(i); $('word' + i).textContent = 'Pause'; $('play' + i).setAttribute('aria-pressed', true); let last = performance.now();
  const step = now => { const dt = Math.min(100, now - last) / 1000; if (still && now - last < 400) { run[i] = requestAnimationFrame(step); return; } last = now;
    if (i) { t1 += dt * .2; if (t1 > 11134.95) t1 = 11132.6; $('time1').value = t1 - 10000; near.draw(); } else { t = onward(t + dt * +$('speed').value); sync(); redraw(); }
    run[i] = requestAnimationFrame(step); }; run[i] = requestAnimationFrame(step);
});
document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { const [i, f] = b.dataset.z.split(','); if (i === '1') look.zoom = Math.min(60, Math.max(.7, look.zoom * f)); else (i === '0' ? all : near).scale *= +f; redraw(); });
/* ---------- one panel at a time, opened from the worded row by the picture ---------- */
const doors = [...document.querySelectorAll('[data-door]')], wide = matchMedia('(min-width:900px),(min-width:640px) and (max-height:520px)'), fits = k => k === 'light' ? tab < 2 && !!cobsHas(chosen) : doors.some(b => b.dataset.door === k && b.dataset.for.includes(tab)); let panel = '';
const typing = on => $('p-find').setAttribute('data-typing', on ? 'yes' : 'no');      // while typing on a phone the finder sits at the top, clear of the keyboard
const panelTo = k => {                             // on a wide screen one panel is always open; on a phone none need be
  panel = k && fits(k) ? k : wide.matches ? (doors.find(b => fits(b.dataset.door)) || { dataset: {} }).dataset.door || '' : '';
  for (const b of doors) { const d = b.dataset.door; b.setAttribute('aria-expanded', d === panel); $('p-' + d).hidden = d !== panel; }
  $('picked').setAttribute('aria-expanded', panel === 'find'); $('lightdoor').setAttribute('aria-expanded', panel === 'light'); $('p-light').hidden = panel !== 'light'; $('lightdoor').style.display = panel === 'light' && !wide.matches ? 'none' : ''; typing(false); if (panel === 'light') { $('p-light').scrollTop = 0; bright(); }
};
const shut = () => { const b = panel === 'light' ? $('lightdoor') : doors.find(b => b.dataset.door === panel); panelTo(''); b?.focus?.(); };
doors.forEach(b => b.onclick = () => panelTo(panel === b.dataset.door && !wide.matches ? '' : b.dataset.door));
document.querySelectorAll('[data-shut]').forEach(b => b.onclick = shut);
$('picked').onclick = () => panelTo(panel === 'find' && !wide.matches ? '' : 'find');
$('find').addEventListener('focus', () => typing(true));
wide.addEventListener?.('change', () => panelTo(panel));
$('about').onclick = () => { $('notes').scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' }); $('notes').focus?.({ preventScroll: true }); };
$('up').onclick = () => { $('top').scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' }); $('about').focus?.({ preventScroll: true }); };
const unshare = () => { $('sharing').hidden = true; $('share').setAttribute('aria-expanded', false); };
$('unshare').onclick = () => { unshare(); $('share').focus?.(); };
window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sharing').hidden) { unshare(); $('share').focus?.(); } else if ($('p-find').getAttribute('data-typing') === 'yes' || (panel && !wide.matches)) shut(); });
const open = n => { tab = n; [0, 1, 2].forEach(i => { $('t' + i).setAttribute('aria-selected', i === n); $('v' + i).hidden = i !== n; }); document.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.includes(n); }); $('pick0').hidden = n === 1; $('pick1').hidden = n !== 1; if (n === 2) stop(0); else stop(1); panelTo(panel); if (ready) n === 1 ? cams() : onSlider(); redraw(); };
[0, 1, 2].forEach(i => $('t' + i).onclick = () => open(i)); drawn.open = open; drawn.setCam = c => { cam = c; look.zoom = 1; look.pan = [0, 0]; cams(); look.draw(); }; drawn.views = { all, look, near };

/* ---------- brightness over time: readings from COBS, one dot each ---------- */
const cobs = { index: null, files: {}, name: '', data: null, parts: [], part: null, key: '', plate: null, box: null, dpr: 1 };
const KINDS = [['v', 'By eye', '#c98500'], ['c', 'By camera', '#3987e5']], cobsMid = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; };
const cobsHas = c => c && !c.rock ? cobs.index?.names[c.name] : null, readings = n => `${n.toLocaleString('en-CA')} brightness reading${n === 1 ? '' : 's'}`;
function cobsUnpack(raw) { // stored as steps in tenths of a day, then tenths of a magnitude
  const out = {}; for (const [k] of KINDS) { let d = 0; const a = raw[k] || [], r = out[k] = []; for (let i = 0; i < a.length; i += 2) { d += a[i]; r.push([d / 10, a[i + 1] / 10]); } } return out;
}
function cobsParts(data) { // readings with a break of over 120 days between them are drawn apart
  const all = KINDS.flatMap(([k]) => data[k].map(r => [r[0], r[1], k])).sort((a, b) => a[0] - b[0]), parts = []; let p = null;
  for (const r of all) { if (!p || r[0] - p.b > 120) parts.push(p = { a: r[0], b: r[0], rows: [] }); p.b = r[0]; p.rows.push(r); }
  for (const p of parts) {
    const span = p.b - p.a; p.wide = Math.max(1, Math.min(15, span / 30)); p.line = {};
    for (const [k] of KINDS) { const bins = new Map(); for (const r of p.rows) if (r[2] === k) { const i = Math.floor((r[0] - p.a) / p.wide); if (!bins.has(i)) bins.set(i, []); bins.get(i).push(r); }
      p.line[k] = [...bins.values()].filter(q => q.length >= 3).map(q => [cobsMid(q.map(r => r[0])), cobsMid(q.map(r => r[1]))]); } // the middle reading of each step, only where there are 3 or more
    const pts = KINDS.flatMap(([k]) => p.line[k]), top = (pts.length ? pts : p.rows).reduce((x, r) => r[1] < x[1] ? r : x); p.peak = top[0];
  }
  return parts;
}
const cobsNear = (p, t) => [1, 2, 5].find(n => p.rows.filter(r => Math.abs(r[0] - t) <= n).length >= 5) || 5; // the shortest time that holds 5 readings, since a comet can fade fast
const cobsAt = (p, t, n) => KINDS.map(([k, name]) => [name, p.rows.filter(r => r[2] === k && Math.abs(r[0] - t) <= n).map(r => r[1])]).filter(x => x[1].length);
function bright() {
  const has = cobsHas(chosen), door = $('lightdoor'), was = door.hidden; door.hidden = !has || tab > 1; if (has) $('lightn').textContent = readings(has[1]);
  if (panel === 'light' && door.hidden) { panelTo(wide.matches ? 'find' : chosen || dot ? 'find' : ''); return; } if (panel !== 'light' || !has) return;
  if (cobs.name !== chosen.name) {
    const name = cobs.name = chosen.name; cobs.data = null; cobs.part = null; cobs.key = ''; $('light-t').textContent = name; $('light-say').textContent = 'Loading the readings'; $('light-now').textContent = ''; $('light-steps').hidden = true;
    (cobs.files[has[0]] ||= get('cobs/' + has[0] + '.json?v=20261229f')).then(f => { if (cobs.name !== name) return; cobs.data = cobsUnpack(f[name]); cobs.parts = cobsParts(cobs.data); bright(); }).catch(e => { console.warn(e); delete cobs.files[has[0]]; if (cobs.name === name) { cobs.name = ''; $('light-say').textContent = 'The readings did not load. Close this and open it again.'; } });
  }
  if (!cobs.data) return; const far = p => t < p.a ? p.a - t : t > p.b ? t - p.b : 0, p = cobs.parts.reduce((x, q) => far(q) < far(x) ? q : x), i = cobs.parts.indexOf(p), n = cobs.parts.length; cobs.part = p;
  $('light-say').textContent = `${when(p.a)} to ${when(p.b)}: ${readings(p.rows.length)}` + (n > 1 ? `. Part ${i + 1} of ${n}, split where nobody measured for 4 months or more.` : '.');
  $('light-steps').hidden = false; $('light-prev').hidden = $('light-next').hidden = n < 2; $('light-prev').disabled = !i; $('light-next').disabled = i === n - 1;
  const near = cobsNear(p, t), at = cobsAt(p, t, near); $('light-now').textContent = at.length ? `Around ${when(t)}: ` + at.map(([name, m]) => `${name.toLowerCase()} ${m.length < 3 ? m.map(x => x.toFixed(1)).join(' and ') : `about ${cobsMid(m).toFixed(1)}`} (${m.length} reading${m.length === 1 ? '' : 's'})`).join(', ') + `. Counted within ${near} day${near > 1 ? 's' : ''}.` : `No readings within ${near} days of ${when(t)}.` + (t > p.b ? ` The last before it is from ${when(p.b)}.` : t < p.a ? ` The first after it is from ${when(p.a)}.` : '');
  cobsDraw();
}
function cobsDraw() {
  const cv = $('light-c'), r = cv.getBoundingClientRect(), W = r.width, H = r.height, p = cobs.part; if (!p || !W || !H) return; const dpr = Math.min(2, devicePixelRatio || 1), g = cv.getContext('2d');
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cobs.key = ''; }
  const L = 30, R = 8, T = 16, B = 20, pad = Math.max(1, (p.b - p.a) * .02), x0 = p.a - pad, x1 = p.b + pad; let lo = 99, hi = -99; for (const q of p.rows) { if (q[1] < lo) lo = q[1]; if (q[1] > hi) hi = q[1]; } lo = Math.floor(lo - .2); hi = Math.ceil(hi + .2);
  const X = d => L + (d - x0) / (x1 - x0) * (W - L - R), Y = m => T + (m - lo) / (hi - lo) * (H - T - B); cobs.box = { L, R, W, x0, x1 };
  const key = [cobs.name, p.a, W, H, dpr].join(); if (key !== cobs.key) { // the readings are drawn once and kept, since the date line moves over them while it plays
    cobs.key = key; const o = cobs.plate = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const q = o.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0); q.font = '12px Archivo,system-ui,sans-serif'; q.lineWidth = 1;
    const step = hi - lo > 12 ? 4 : hi - lo > 5 ? 2 : 1; q.textAlign = 'right'; q.textBaseline = 'middle'; for (let m = Math.ceil(lo / step) * step; m <= hi; m += step) { q.strokeStyle = '#2a2930'; q.beginPath(); q.moveTo(L, Y(m)); q.lineTo(W - R, Y(m)); q.stroke(); q.fillStyle = '#b3aea4'; q.fillText(m, L - 6, Y(m)); }
    q.textBaseline = 'alphabetic'; q.textAlign = 'center'; const d0 = new Date(utc(x0)), months = (x1 - x0) / 30.4, every = [1, 2, 3, 6, 12, 24, 60, 120].find(k => months / k <= Math.max(2, W / 95)) || 240, days = months < 2.2; // dates under the picture, never closer than they can be read
    if (days) { const k = Math.max(1, Math.ceil((x1 - x0) / Math.max(2, W / 80))); for (let d = Math.ceil(x0 / k) * k; d < x1; d += k) tick(d + .5, when(d + .5).replace(/ \d{4}$/, '')); }
    else for (let y = d0.getUTCFullYear(), m = Math.ceil(d0.getUTCMonth() / every) * every, i = 0; i < 400; i++, m += every) { const D = Date.UTC(every >= 12 ? y - y % (every / 12) + m / 12 : y, every >= 12 ? 0 : m), d = tdb(D); if (d > x1) break; if (d >= x0) tick(d, every >= 12 ? String(new Date(D).getUTCFullYear()) : when(d + .01).replace(/^\d+ /, '')); }
    function tick(d, s) { const x = X(d); if (x < L + 4 || x > W - R) return; q.strokeStyle = '#3b3a42'; q.beginPath(); q.moveTo(x, H - B); q.lineTo(x, H - B + 4); q.stroke(); const w = q.measureText(s).width / 2; q.fillStyle = '#b3aea4'; if (x - w > 2 && x + w < W - 1) q.fillText(s, x, H - 4); }
    if (chosen.ch.length) { const o = M.pass(chosen, (p.a + p.b) / 2); if (!o.far && o.t > x0 && o.t < x1) { const x = X(o.t), s = 'Closest to the Sun', w = q.measureText(s).width; q.strokeStyle = '#77737f'; q.setLineDash([2, 4]); q.beginPath(); q.moveTo(x, T); q.lineTo(x, H - B); q.stroke(); q.setLineDash([]); q.fillStyle = '#b3aea4'; q.textAlign = 'left'; q.fillText(s, Math.max(L, Math.min(W - R - w, x - w / 2)), 11); } }
    const many = p.rows.length, size = many > 3000 ? 1.2 : many > 600 ? 1.6 : many > 80 ? 2.2 : 3; for (const [k, , col] of KINDS) { q.fillStyle = col; q.globalAlpha = many > 3000 ? .3 : many > 600 ? .45 : .75; for (const a of p.rows) if (a[2] === k) { q.beginPath(); q.arc(X(a[0]), Y(a[1]), size, 0, 7); q.fill(); } }
    q.globalAlpha = 1; q.lineJoin = 'round'; for (const [k, , col] of KINDS) for (const [w, c] of [[4.5, '#141418'], [2.2, col]]) { q.strokeStyle = c; q.lineWidth = w; q.beginPath(); let last = null; for (const a of p.line[k]) { if (last && a[0] - last[0] <= Math.max(3 * p.wide, 4)) q.lineTo(X(a[0]), Y(a[1])); else q.moveTo(X(a[0]), Y(a[1])); last = a; } q.stroke(); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(cobs.plate, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (t >= x0 && t <= x1) { const x = X(t); g.strokeStyle = '#141418'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke(); g.strokeStyle = '#f4f0e8'; g.lineWidth = 1.6; g.stroke(); }
}
const cobsGo = d => { stop(0); t = clamp(d); sync(); redraw(); };
$('light-c').onclick = e => { const b = cobs.box, r = $('light-c').getBoundingClientRect(); if (b) cobsGo(Math.max(b.x0, Math.min(b.x1, b.x0 + (e.clientX - r.left - b.L) / (b.W - b.L - b.R) * (b.x1 - b.x0)))); };
$('light-peak').onclick = () => cobsGo(cobs.part.peak); $('light-prev').onclick = () => cobsGo(cobs.parts[cobs.parts.indexOf(cobs.part) - 1].peak); $('light-next').onclick = () => cobsGo(cobs.parts[cobs.parts.indexOf(cobs.part) + 1].peak);
$('lightdoor').onclick = () => { panelTo(panel === 'light' && !wide.matches ? '' : 'light'); };
new ResizeObserver(() => cobsDraw()).observe($('light-c'));

/* ---------- share links: the whole view as one name of letters, digits and hyphens ---------- */
const slug = n => plain(n).replace(/[^a-z0-9]/g, ''), wrap = (x, n) => ((Math.round(x) % n) + n) % n, cap = (x, a, b) => Math.max(a, Math.min(b, x)), logs = x => Math.round(Math.log(x) * 1000), DEG = Math.PI / 180;
const stamp = t => new Date(Math.round(utc(t))).toISOString().replace(/\D/g, '');
const code = () => { const a = ['v' + tab, 'd' + stamp(t)], b = xs => xs.reduce((s, x, i) => s + (x ? 1 << i : 0), 0), pan = x => cap(Math.round(x), -99999, 99999) + 100000;
  if (chosen) a.push('o' + slug(chosen.name)); if (dot) a.push('k' + dot.key); if (show.ai) a.push('g1'); if (centre !== 'Sun') a.push('m' + centre.toLowerCase());
  a.push('a' + wrap(all.yaw / DEG * 100, 36000), 'b' + Math.round(all.pitch / DEG * 100 + 9000), 'z' + logs(all.scale), 's' + b([show[0], show[1], show.fam, show.rock, on.comets, on.stars, on.planets, on.pic]));
  if (tab === 1 || cam !== 'c3') a.push('c' + cam, 'e' + (logs(look.zoom) + 1000), 'x' + pan(look.pan[0]), 'w' + pan(look.pan[1]));
  if (b(on1) !== 7) a.push('n' + b(on1));
  if (tab === 2) a.push('t' + Math.round((t1 - 11132) * 1440), 'u' + wrap(near.yaw / DEG * 100, 36000), 'r' + Math.round(near.pitch / DEG * 100 + 9000), 'q' + logs(near.scale));
  if (from) a.push('f' + slug(from));
  return a.join('-'); };
function openCode(h) { h = h.toLowerCase();                             // anything it can't read is left as it was
  if (!/^v[012]-d\d{17}(-[a-z][a-z0-9]+)*$/.test(h)) return false; const f = Object.fromEntries(h.split('-').map(s => [s[0], s.slice(1)])), num = (k, a, b) => /^\d{1,7}$/.test(f[k] || '') ? cap(+f[k], a, b) : null, use = (k, a, b, go) => { const x = num(k, a, b); if (x !== null) go(x); };
  const d = f.d, ms = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +d.slice(8, 10), +d.slice(10, 12), +d.slice(12, 14), +d.slice(14)); stop(0); stop(1); t = clamp(tdb(ms));
  use('s', 0, 255, s => { [show[0], show[1], show.fam, show.rock, on.comets, on.stars, on.planets, on.pic] = [...Array(8)].map((_, i) => !!(s >> i & 1)); });
  chosen = f.o ? [...M.comets, ...M.rocks].find(c => slug(c.name) === f.o) || null : null; if (chosen?.rock) show.rock = true;
  dot = f.k && !chosen ? dots.find(d => d.key === f.k) || null : null; show.ai = f.g === '1'; if (dot && f.a === undefined) faceDot(dot);
  setCentre(f.m === 'earth' ? 'Earth' : f.m === 'comet' ? 'comet' : 'Sun');
  use('a', 0, 35999, x => { all.yaw = x / 100 * DEG; }); use('b', 0, 18000, x => { all.pitch = cap((x - 9000) / 100 * DEG, -1.57, 1.57); }); use('z', 693, 15202, x => { all.scale = cap(Math.exp(x / 1000), 2, 4e6); });
  cam = Object.keys(M.CAMS).includes(f.c) ? f.c : 'c3'; look.zoom = 1; look.pan = [0, 0]; use('e', 643, 5094, x => { look.zoom = cap(Math.exp((x - 1000) / 1000), .7, 60); }); use('x', 1, 199999, x => { look.pan[0] = x - 100000; }); use('w', 1, 199999, x => { look.pan[1] = x - 100000; });
  use('t', 864, 4248, x => { t1 = 11132 + x / 1440; $('time1').value = t1 - 10000; }); [0, 1, 2].forEach(i => { on1[i] = true; $('n' + i).setAttribute('aria-pressed', true); }); use('n', 0, 7, s => { [0, 1, 2].forEach(i => { on1[i] = !!(s >> i & 1); $('n' + i).setAttribute('aria-pressed', on1[i]); }); });
  use('u', 0, 35999, x => { near.yaw = x / 100 * DEG; }); use('r', 0, 18000, x => { near.pitch = cap((x - 9000) / 100 * DEG, -1.57, 1.57); }); use('q', 693, 15202, x => { near.scale = cap(Math.exp(x / 1000), 2, 4e6); }); from = ['GOES-19', 'SOHO', 'STEREO-A'].find(k => slug(k) === f.f) || ''; mark();
  marks(); ['comets', 'stars', 'planets', 'pic'].forEach((k, i) => $('m' + i).setAttribute('aria-pressed', on[k])); note(''); sync(); open(+f.v); return true;
}
const HERE = () => (document.querySelector('meta[name=home]')?.content || location.href.split('#')[0]);
$('share').onclick = async () => { const u = HERE() + '#' + code(), b = $('link'); b.value = u; $('sharing').hidden = false; $('share').setAttribute('aria-expanded', true); let ok = true; try { await navigator.clipboard.writeText(u); } catch { ok = false; b.select(); } $('copied').textContent = ok ? 'Link copied. It opens this same view.' : 'Copy this link. It opens this same view.'; };
window.addEventListener('hashchange', () => { if (ready) openCode(location.hash.slice(1)); }); drawn.code = code; drawn.openCode = openCode;
const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
panelTo('');
drawn.cobs = cobs; get('cobs/index.json?v=20261229f').then(i => { cobs.index = i; if (ready) facts(); }).catch(e => console.warn('No COBS readings', e));
drawn.loaded = Promise.all([M.load(get), news, get('dots3d.json?v=20261229b').catch(e => { console.warn(e); return []; })]).then(([, u, a]) => { dots = a; drawn.dots = a; try { M.patch(u); } catch (e) { console.warn('The weekly file could not be used', e); } ready = true; t = clamp(t); sync(); cams(); if (!openCode(location.hash.slice(1))) redraw(); }).catch(e => { $('date0').textContent = 'The orbit files did not load. Reload the page to try again.'; console.error(e); });
}

const packs = {}; let index; const grab = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
function packed(f) { return (index ||= grab('packs.json')).then(w => packs[w[f]] ||= grab(w[f])).then(p => 'data:image/jpeg;base64,' + p[f]); }

    return window.viewer;
  })(
    {addEventListener: (k, f) => { if (k !== 'hashchange') real.addEventListener(k, e => { if (host.classList.contains('on')) f(e); }); }},
    {getElementById: id => root.getElementById(id), querySelector: q => q === 'meta[name=home]' ? {content: HOME} : root.querySelector(q), querySelectorAll: q => root.querySelectorAll(q), createElement: t => real.document.createElement(t)},
    {hash: '', href: HOME},
    {log: (...a) => real.console.log(...a), warn: (...a) => real.console.warn(...a), error: (...a) => { fail(...a); real.console.error(...a); }},
    u => { all++; tell({type: 'load', got, all}); return real.fetch('space/' + u).then(r => { if (!r.ok) { fail(`The file ${u} did not load`); return r; } const json = r.json.bind(r); r.json = () => json().then(j => { got++; tell({type: 'load', got, all}); return j; }); return r; }, e => { fail(`The file ${u} did not load`); throw e; }); },
    // the viewer draws when the browser says it is time; if that never comes, a timer does it
    ...(() => { const open = new Map(); let n = 0; return [f => { const k = ++n, o = {}; open.set(k, o); const go = (how, t) => { if (!open.delete(k)) return; real.cancelAnimationFrame(o.a); clearTimeout(o.b); facts[how]++; try { f(t); facts.ran++; } catch (e) { fail(e); throw e; } }; o.a = real.requestAnimationFrame(t => go('screen', t)); o.b = setTimeout(() => go('timer', performance.now()), 150); return k; }, k => { const o = open.get(k); if (o) { open.delete(k); real.cancelAnimationFrame(o.a); clearTimeout(o.b); } }]; })());
  const $ = id => root.getElementById(id), small = document.createElement('canvas'); small.width = small.height = 48;
  const seen = () => { // is there light on the picture that is on show?
    const c = [...root.querySelectorAll('canvas')].find(c => !c.closest('[hidden]')); if (!c?.width || !c.height) return false;
    const g = small.getContext('2d', {willReadFrequently: true}), lit = (...a) => { g.clearRect(0, 0, 48, 48); g.drawImage(c, ...a); const d = g.getImageData(0, 0, 48, 48).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) n++; return n > 3; };
    return lit(0, 0, 48, 48) || lit(c.width / 2 - 24, c.height / 2 - 24, 48, 48, 0, 0, 48, 48);
  };
  const plain = () => { const c = [...root.querySelectorAll('canvas')].find(c => !c.closest('[hidden]')); let pen = 'no'; try { pen = c.getContext('2d') ? 'yes' : 'no'; } catch (e) { pen = e.message; } const r = c.getBoundingClientRect();
    return `Picture ${c.width} by ${c.height}, on screen ${Math.round(r.width)} by ${Math.round(r.height)}. Can draw: ${pen}. Drawings run: ${facts.ran}, by screen ${facts.screen}, by timer ${facts.timer}. Files ${got} of ${all}. Error: ${facts.err || 'none'}. View ${api.code().slice(0, 28)}.`; };
  host.viewer = api; // read by the checks
  const base = api.loaded.then(() => api.code());
  return {root, viewer: api, seen, plain, base, rest: () => { for (const id of ['play0', 'play1']) if ($(id).getAttribute('aria-pressed') === 'true') $(id).click(); }};
};
