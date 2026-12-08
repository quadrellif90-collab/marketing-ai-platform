// Pricing rules from Spiaggia 55 Studio, adapted to the catalog in Supabase.
// This factory also runs as part of the browser script.
export function studioPricing() {
  const CODES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const DAY_MS = 86400000;
  function euro(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(number);
  }
  const cents = n => Math.round(Number(n) * 100);
  function parseISO(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError('Usa una data nel formato AAAA-MM-GG.');
    const date = new Date(`${value}T12:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Data di calendario non valida.');
    return date;
  }
  function dayDiff(a, b) { return Math.round((parseISO(a) - parseISO(b)) / DAY_MS); }
  function plusDays(date, days) { const result = parseISO(date); result.setUTCDate(result.getUTCDate() + days); return result.toISOString().slice(0, 10); }
  function wholeDays(days) {
    const number = Number(days);
    if (!Number.isInteger(number) || number < 1 || number > 120) throw new RangeError('La durata deve essere un numero intero da 1 a 120 giorni.');
    return number;
  }

  /** Classifies every day of a stay. A mixed-season stay requires a manual quote. */
  function classifyStay(pricing, startDate, days) {
    const start = parseISO(startDate);
    const duration = wholeDays(days);
    const end = parseISO(plusDays(startDate, duration - 1));
    const highStart = parseISO(pricing?.rules?.highStart);
    const highEnd = parseISO(pricing?.rules?.highEnd);
    if (highStart > highEnd) throw new RangeError('Intervallo stagionale non valido.');
    if (start.getUTCFullYear() !== highStart.getUTCFullYear() || end.getUTCFullYear() !== highEnd.getUTCFullYear()) {
      throw new RangeError(`Il calendario verificato riguarda il ${highStart.getUTCFullYear()}.`);
    }
    if (start >= highStart && end <= highEnd) return 'high';
    if (end < highStart || start > highEnd) return 'low';
    return 'mixed';
  }

  function quote(pricing, options = {}) {
    const days = wholeDays(options.days);
    const { code } = options;
    let season = options.season;
    if (options.startDate) {
      const classified = classifyStay(pricing, options.startDate, days);
      if (classified === 'mixed') throw new RangeError('Soggiorno tra due stagioni: serve un preventivo manuale.');
      if (season && season !== classified) throw new RangeError('La stagione selezionata non corrisponde alle date.');
      season = classified;
    }
    if (!['low', 'high'].includes(season)) throw new RangeError('Scegli una sola stagione; i periodi misti richiedono un preventivo manuale.');
    if (season === 'high' && pricing?.rules?.highStart && pricing?.rules?.highEnd) {
      const highDays = dayDiff(pricing.rules.highEnd, pricing.rules.highStart) + 1;
      if (days > highDays) throw new RangeError(`L’alta stagione contiene ${highDays} giorni: ${days} giorni consecutivi non possono ricadervi interamente. Serve un preventivo manuale per il periodo misto.`);
    }
    if (!CODES.includes(code)) throw new RangeError('Configurazione di ombrellone e lettini non valida.');
    const rates = pricing?.[season]?.[code];
    if (!Array.isArray(rates) || rates.length !== 31) throw new TypeError('Listino incompleto per la configurazione selezionata.');
    const dailyCents = cents(rates[0]);
    const totalCents = days <= 31 ? cents(rates[days - 1]) : cents(pricing.extended?.[season]?.[code]) * days;
    if (![dailyCents, totalCents].every(n => Number.isSafeInteger(n) && n > 0)) throw new TypeError('Importo del listino non valido.');
    const baselineCents = dailyCents * days;
    const beds = Number(code[1]);
    const position = { A: '1ª fila', B: '2ª fila', C: 'Dalla 3ª fila' }[code[0]];
    const seasonLabel = season === 'low' ? 'Bassa stagione' : 'Alta stagione';
    const year = pricing.rules?.highStart?.slice(0, 4) || '2027';
    const dayMonth = value => new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(parseISO(value));
    const period = pricing.rules?.highStart && pricing.rules?.highEnd
      ? season === 'low' ? `fino al ${dayMonth(plusDays(pricing.rules.highStart, -1))} e dal ${dayMonth(plusDays(pricing.rules.highEnd, 1))}` : `dal ${dayMonth(pricing.rules.highStart)} al ${dayMonth(pricing.rules.highEnd)}`
      : 'periodo da verificare';
    const total = totalCents / 100;
    const daily = total / days;
    const baseline = baselineCents / 100;
    const saving = (baselineCents - totalCents) / 100;
    const conditions = `${days} giorni consecutivi, ombrellone e ${beds} ${beds === 1 ? 'lettino' : 'lettini'}, ${position.toLowerCase()}. ${seasonLabel} ${year} (${period}); soggiorno interamente nella stessa fascia stagionale. Totale ${euro(total)}. Confronto con ${days} singole giornate da ${euro(dailyCents / 100)}. Disponibilità da verificare.`;
    return { total, daily, baseline, saving, percent: baseline ? (saving / baseline) * 100 : 0, perPerson: daily / beds, days, code, beds, position, season, seasonLabel, conditions, referenceDaily: dailyCents / 100, sourceLabel: 'Tariffe massime applicabili da listino', year };
  }


  function fromCatalog(catalog) {
    const rules = {highStart:'2027-08-01',highEnd:'2027-09-05'};
    const rates = {low:{},high:{},extended:{low:{},high:{}},rules};
    for (const season of ['low','high']) {
      for (const code of CODES) rates[season][code] = Array(31).fill(null);
    }
    for (const row of catalog) {
      const {season,code,days,unit} = row.attributes ?? {};
      if (!['low','high'].includes(season) || !CODES.includes(code) || row.currency !== 'EUR') continue;
      const amount = Number(row.price_cents) / 100;
      if (unit === 'daily' && days === null) rates.extended[season][code] = amount;
      if (unit === 'total' && Number.isInteger(days) && days >= 1 && days <= 31) rates[season][code][days-1] = amount;
    }
    return rates;
  }

  return {euro,quote,fromCatalog};
}
