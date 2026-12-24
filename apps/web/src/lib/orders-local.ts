/**
 * The private keys of orders placed in this browser (number → key), so the confirmation page
 * can show an order after the payment page sends the shopper back with only its number.
 */
const KEY = "tv_orders";

export function rememberOrder(number: string, key: string) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>;
    all[number] = key;
    const entries = Object.entries(all).slice(-20);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage blocked: the emailed or texted link still works */
  }
}

export function orderKey(number: string): string | null {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>)[number] ?? null;
  } catch {
    return null;
  }
}

/** Send the browser to a payment page that expects a form POST. */
export function postTo(url: string, fields: Record<string, string>) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = url;
  for (const [k, v] of Object.entries(fields)) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  }
  document.body.appendChild(f);
  f.submit();
}
