// Notifiche locali (Capacitor LocalNotifications), funzionano offline.
const LN = () => window.Capacitor?.Plugins?.LocalNotifications;
export const isNative = () => Boolean(window.Capacitor?.isNativePlatform?.());

export const DEFAULT_ALERTS = { before: 45, atOpen: true, beforeClose: 20 };

function baseId(evId) {
  let h = 0;
  for (const c of evId) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (Math.abs(h) % 200000) * 10;
}

const at = (date, time) => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0);
};

export function plan(ev, s) {
  if (!ev.date || !ev.start) return [];
  const open = at(ev.date, ev.queueOpen || ev.start);
  const what = ev.author ? `${ev.author}${ev.location ? ' · ' + ev.location : ''}` : ev.title;
  const label = ev.queueOpen ? 'la fila' : "l'evento";
  const list = [];
  if (s.before > 0)
    list.push({
      k: 0,
      at: new Date(open - s.before * 60000),
      title: `Tra ${s.before} min apre ${label}`,
      body: `${what} — ${ev.queueOpen ? 'fila dalle ' + ev.queueOpen + ', ' : ''}inizio ${ev.start}`,
    });
  if (s.atOpen)
    list.push({
      k: 1,
      at: open,
      title: ev.queueOpen ? 'Fila aperta adesso' : 'Inizia adesso',
      body: `${what}${ev.queueClose ? ' — la fila chiude alle ' + ev.queueClose : ''}`,
    });
  if (ev.queueClose && s.beforeClose > 0)
    list.push({
      k: 2,
      at: new Date(at(ev.date, ev.queueClose) - s.beforeClose * 60000),
      title: `Fila chiude tra ${s.beforeClose} min!`,
      body: `${what} — chiusura alle ${ev.queueClose}`,
    });
  return list;
}

export async function ensurePermission() {
  const ln = LN();
  if (!isNative() || !ln) return false;
  let p = await ln.checkPermissions();
  if (p.display !== 'granted') p = await ln.requestPermissions();
  try {
    const ex = await ln.checkExactNotificationSetting?.();
    if (ex && ex.exact_alarm !== 'granted') await ln.changeExactNotificationSetting();
  } catch {}
  return p.display === 'granted';
}

export async function cancelFor(ev) {
  const ln = LN();
  if (!isNative() || !ln) return;
  const b = baseId(ev.id);
  await ln.cancel({ notifications: [0, 1, 2].map((k) => ({ id: b + k })) });
}

export async function scheduleFor(ev, s) {
  const ln = LN();
  if (!isNative() || !ln) return 0;
  await cancelFor(ev);
  if (ev.done) return 0;
  const now = Date.now();
  const b = baseId(ev.id);
  const notifications = plan(ev, s)
    .filter((n) => n.at.getTime() > now + 5000)
    .map((n) => ({
      id: b + n.k,
      title: n.title,
      body: n.body,
      schedule: { at: n.at, allowWhileIdle: true },
      extra: { eventId: ev.id },
    }));
  if (notifications.length) await ln.schedule({ notifications });
  return notifications.length;
}

export async function rescheduleAll(events, s) {
  let n = 0;
  for (const ev of events) n += await scheduleFor(ev, s);
  return n;
}

export async function testNotification() {
  const ln = LN();
  if (isNative() && ln) {
    await ensurePermission();
    await ln.schedule({
      notifications: [{ id: 9, title: 'Prova notifica', body: 'Le notifiche funzionano 👍', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }],
    });
    return 'Arriva tra 5 secondi';
  }
  return 'Le notifiche funzionano solo nell’app Android';
}

export function onTap(handler) {
  LN()?.addListener?.('localNotificationActionPerformed', (a) => handler(a.notification?.extra?.eventId));
}
