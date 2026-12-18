const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark });
const { t, second, well, accent, muted, root } = system({ ground: P("#FFFFFF", "#1C1C1E"), well: P("#F2F4F8", "#2C2C2E"), accent: P("#2459D6", "#6E9BFF") });
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const KIND = { event: ["calendar", "Meeting"], mail: ["envelope", "Email"], task: ["list-checks", "Reminder"], note: ["info", "Heads-up"] };
const HOSTS = ["mail.google.com", "app.todoist.com", "calendar.google.com"];
const text = v => (typeof v === "string" ? v.trim() : "");
const link = v => { const u = text(v); return HOSTS.some(h => u.startsWith("https://" + h + "/")) ? u : ""; };
const num = (v, n) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : n);

widget = {
  layout: 2,
  initialState: { at: 0, headline: "", items: [], meetings: 0, emails: 0, tasks: 0 },
  refreshMinutes: 720,
  async load(ctx) {
    const d = storage.get("data", null), s = ctx.state, at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    s.headline = d ? text(d.headline) : "";
    s.items = (d && Array.isArray(d.items) ? d.items : []).filter(i => i && KIND[i.kind] && i.kind !== "note" && text(i.title)).slice(0, 12)
      .map(i => ({ kind: i.kind, title: text(i.title), meta: text(i.meta), url: link(i.url) }));
    const by = k => s.items.filter(i => i.kind === k).length;
    s.meetings = num(d?.meetings, by("event")); s.emails = num(d?.emails, by("mail")); s.tasks = num(d?.tasks, by("task"));
  },
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const s = ctx.state, f = ctx.family, H = ctx.height, small = f === "small", medium = f === "medium", xl = f === "extraLarge", wide = f === "extraWide";
    const today = dayOf(ctx.now, ctx.timeZone), weekday = sayDay(today, ctx.locale, { weekday: "long" }), date = sayDay(today, ctx.locale, { day: "numeric", month: "long" });
    const old = s.at > 0 && ctx.now - s.at > 2 * DAY;
    const counts = [s.meetings ? count(s.meetings, "meeting") : "No meetings", count(s.emails, "email"), count(s.tasks, "task")].join(" · ");
    const note = s.headline ? [{ kind: "note", title: s.headline, meta: "Heads-up", url: "" }] : [];
    const base = { ...root, spacing: 0, align: "leading" };
    const age = z => old ? HStack({ spacing: 4, height: z * 1.2, maxWidth: "infinity" }, second("Brief from", z, { fixedSize: true }), Text({ date: s.at, style: "relative", font: z, color: muted, lineLimit: 1, ...LEFT })) : null;
    // one row: the kind's icon, the title, its meta line
    const row = (it, h, z, lines = 2, meta = true) => {
      const [icon, label] = KIND[it.kind], hot = it.kind === "note";
      const body = HStack({ spacing: 12, height: h, ...LEFT },
        Icon(icon, { font: 17, color: hot ? accent : muted, style: hot ? "fill" : undefined, width: 20, label, frameAlign: "top", padding: { top: 1 } }),
        VStack({ align: "leading", spacing: 6, ...LEFT },
          t(it.title, z, "semibold", { lineLimit: lines, ...LEFT, color: hot ? accent : undefined, privacy: true }),
          meta && it.meta ? second(it.meta, z, { lineLimit: 1, ...LEFT, privacy: !hot }) : null));
      return it.url ? Link(it.url, { height: h, maxWidth: "infinity" }, body) : body;
    };
    const all = note.concat(s.items);
    // nothing yet, or a clear day
    if (!all.length) {
      const big = s.at ? "A clear day" : "Brief at 7 am", line = s.at ? "Nothing needs you" : "First one soon", tight = small || medium;
      return VStack({ ...base, padding: { horizontal: 4, bottom: 4 }, spacing: 4 },
        Icon("sun-horizon", { font: tight ? 28 : 48, style: "duotone", color: accent, fill: P("#FFC53D", "#FFC53D"), label: "Morning" }), Spacer({ minLength: 0 }),
        second(small ? sayDay(today, ctx.locale, { weekday: "short", day: "numeric", month: "short" }) : weekday + ", " + date, tight ? 13 : 15, LEFT),
        t(big, tight ? 20 : 28, "bold", { ...LEFT, accentable: true, lineLimit: 2 }), old ? age(13) : small ? null : second(line, tight ? 13 : 15, LEFT));
    }
    if (small) {
      const h = H - 68;
      const one = it => { const hot = it.kind === "note";
        const body = VStack({ align: "leading", spacing: 0, height: h, ...LEFT, frameAlign: "bottomLeading" },
          t(it.title, 13, "semibold", { lineLimit: 5, ...LEFT, color: hot ? accent : undefined, privacy: true }));
        return it.url ? Link(it.url, { height: h, maxWidth: "infinity" }, body) : body; };
      return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, List({ id: "brief", spacing: 0 },
        Header({ height: 32 }, t(old ? Math.floor((ctx.now - s.at) / DAY) + "d old" : sayDay(today, ctx.locale, { weekday: "short", day: "numeric" }), 15, "semibold", { minScale: 0.8, ...LEFT })), all.map(one)));
    }
    if (medium) {
      const h = (H - 68) / 2;
      return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, List({ id: "brief", spacing: 0 },
        Header({ height: 32 }, t(old ? weekday + " · old brief" : weekday + ", " + date, 17, "semibold", { minScale: 0.8, ...LEFT })), all.map(it => row(it, h, 13, 2, false))));
    }
    // large, extraLarge, extraWide: the day on top, then the rows
    const top = VStack({ align: "leading", spacing: 4 }, second(weekday + " · " + counts, 15, { minScale: 0.9, ...LEFT }), t(date, 28, "bold", { accentable: true, ...LEFT }), age(13));
    const topH = 56 + (old ? 20 : 0);
    const list = (rows, h, z, meta = true) => List({ id: "brief", spacing: 0 }, Header({ height: 32 }, t(count(s.items.length, "thing") + " for today", 17, "semibold", { minScale: 0.8, ...LEFT })), rows.map(it => row(it, h, z, 2, meta)));
    if (wide) {
      const h = (H - 72) / 4;
      return HStack({ ...base, spacing: 32, align: "top", padding: { horizontal: 4, bottom: 4 } },
        VStack({ align: "leading", spacing: 16, maxWidth: "infinity", maxHeight: "infinity", padding: { top: 4 } }, top,
          s.headline ? VStack({ align: "leading", spacing: 6 }, HStack({ spacing: 6 }, Icon("info", { font: 17, style: "fill", color: accent, label: "Heads-up" }), second("Heads-up", 15)),
            t(s.headline, 20, "semibold", { lineLimit: 3, ...LEFT, color: accent, privacy: true })) : null, Spacer({ minLength: 0 })),
        VStack({ spacing: 0, maxWidth: "infinity", maxHeight: "infinity" }, list(s.items.length ? s.items : all, h, 13)));
    }
    const n = xl ? 5 : 4, room = H - 40 - topH - 16 - 32, h = room / n;
    return VStack({ ...base, spacing: 16, padding: { horizontal: 4, top: 4 } }, top, list(all, h, xl ? 15 : 13, xl));
  },
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("sun-horizon", { font: 17, label: "Today" }), Text(String(ctx.state.items.length), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const s = ctx.state;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("Today", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(s.at ? (s.meetings ? count(s.meetings, "meeting") : "No meetings") : "Brief at 7 am", { font: 15, lineLimit: 1, minScale: 0.6 }),
        s.at ? Text(count(s.emails, "email") + " · " + count(s.tasks, "task"), { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" }) : null); },
    inline: ctx => Text(ctx.state.at ? count(ctx.state.emails, "email") + " · " + count(ctx.state.tasks, "task") : "Morning brief"),
  },
  extraWide: ctx => widget.render(ctx),
};
