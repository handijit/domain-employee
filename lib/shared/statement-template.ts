/** The statement's template as `@handijitcom/doc-template`'s `TemplateDefinition` takes it. */
type StaffStatementTemplate = {
  readonly key: string;
  readonly name: string;
  readonly kind: "report";
  readonly paper: "A4";
  readonly source: string;
};

/** Options of `staffStatementTemplate`. */
type StaffStatementTemplateOptions = {
  /** The template's key in the engine (`service.staff-statement`). */
  readonly key: string;
  readonly name?: string;
  /** What the engine calls a person, in capitals ("USTA"). */
  readonly person?: string;
};

/**
 * The printed statement of a person's account (A4), over `StaffAccount.statement`'s data and the
 * engine's `company`, `letterhead` and `footer`: what was carried in, each movement with what is
 * left after it, and the totals. A box or a line with nothing to say is not there.
 */
const staffStatementTemplate = ({
  key,
  name = "Hesap dökümü",
  person = "PERSONEL",
}: StaffStatementTemplateOptions): StaffStatementTemplate =>
  Object.freeze({
    key,
    name,
    kind: "report",
    paper: "A4",
    source: `{{> letterhead}}
<div class="hd-section">01 · ${person}</div>
<div class="hd-boxes">
<div class="hd-field hd-field--2"><div class="hd-field__label">Ad soyad</div><div class="hd-field__value">{{person.name}}</div></div>
<div class="hd-field"><div class="hd-field__label">Görev</div><div class="hd-field__value">{{person.title | default:"–"}}</div></div>
{{#if person.monthlySalary}}<div class="hd-field"><div class="hd-field__label">Aylık net maaş</div><div class="hd-field__value">{{person.monthlySalary | money}}</div></div>{{/if}}
<div class="hd-field hd-field--key"><div class="hd-field__label">Dönem</div><div class="hd-field__value">{{period}}</div></div>
</div>
<div class="hd-section">02 · HAREKETLER</div>
<table class="hd-table">
<thead><tr><th>Gün</th><th>Hareket</th><th>Açıklama</th><th class="num">Tutar</th><th class="num">Kalan alacak</th></tr></thead>
<tbody>
{{#if opening}}<tr><td></td><td>Devreden</td><td></td><td class="num"></td><td class="num">{{opening | money}}</td></tr>{{/if}}
{{#each rows as row}}
<tr><td>{{row.date | day}}</td><td>{{row.kindLabel}}</td><td>{{row.description | default:"–"}}</td><td class="num">{{row.signed | money}}</td><td class="num">{{row.remaining | money}}</td></tr>
{{else}}
<tr><td colspan="5" class="hd-muted">Bu dönemde hareket yok.</td></tr>
{{/each}}
</tbody>
</table>
<table class="hd-totals">
{{#if totals.entitlement}}<tr><td>Hak edilen</td><td class="num">{{totals.entitlement | money}}</td></tr>
{{/if}}{{#if totals.rentCharged}}<tr><td>{{rentChargedLabel}}</td><td class="num">{{totals.rentCharged | money}}</td></tr>
{{/if}}{{#if totals.rentPaid}}<tr><td>{{rentPaidLabel}}</td><td class="num">{{totals.rentPaid | money}}</td></tr>
{{/if}}{{#if totals.paid}}<tr><td>Ödenen</td><td class="num">{{totals.paid | money}}</td></tr>
{{/if}}<tr><td>{{remainingLabel}}</td><td class="num">{{remainingAmount | money}}</td></tr>
{{#if totals.businessExpenses}}<tr><td>İşletmenin personel masrafı</td><td class="num">{{totals.businessExpenses | money}}</td></tr>
{{/if}}</table>
<p class="hd-note">{{#if totals.businessExpenses}}İşletmenin personel için yaptığı masraf kalan alacağı değiştirmez. {{/if}}Bordro, SGK ve brütten nete hesaplama bu dökümde yoktur.</p>
{{> footer}}`,
  });

export { staffStatementTemplate };
export type { StaffStatementTemplate, StaffStatementTemplateOptions };
