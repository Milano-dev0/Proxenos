// SPDX-License-Identifier: AGPL-3.0-or-later
// The quick-estimate form. All texts are concept (B1) — laten controleren.
import type { FieldErrors, FormState } from '../app/form';
import type { Upload as MeterFile } from '../app/upload';
import { GRID_OPERATORS } from '../config/tariffs-2027';
import { Field } from './Field';
import { Select } from './Select';
import { Upload } from './Upload';

type Patch = (p: Partial<FormState>) => void;

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="mt-3 flex min-h-11 items-center">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mr-3 h-6 w-6 shrink-0" />
      <label htmlFor={id} className="py-2.5">{label}</label>
    </div>
  );
}

const SOURCES: [FormState['source'], string][] = [
  ['jaarafrekening', 'Mijn jaarafrekening (snel)'],
  ['bestand', 'Bestand van mijn slimme meter (nauwkeuriger)'],
];

export function QuickForm({ form: f, errors: e, onChange: set, upload, onUpload, onSubmit, busy }: {
  form: FormState;
  errors: FieldErrors;
  onChange: Patch;
  upload: MeterFile | null;
  onUpload: (u: MeterFile | null) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  const field = (key: keyof FieldErrors & keyof FormState, label: string, hint: string, suffix?: string) => (
    <Field id={key} label={label} hint={hint} suffix={suffix} value={f[key] as string} error={e[key]} onChange={(v) => set({ [key]: v })} />
  );
  const een = f.dalMode === 'een';
  const file = f.source === 'bestand';

  return (
    <form
      method="dialog" // a click before hydration must not GET the household's numbers onto the server
      noValidate
      className="print:order-1"
      onSubmit={(ev) => {
        ev.preventDefault();
        onSubmit();
      }}
    >
      <fieldset className="min-w-0 mt-6">
        <legend className="text-xl font-bold">Hoe wil je je stroomverbruik invullen?</legend>
        {SOURCES.map(([value, label]) => (
          <div key={value} className="mt-3 flex min-h-11 items-center">
            <input id={`source-${value}`} type="radio" name="source" checked={f.source === value} onChange={() => set({ source: value })} className="mr-3 h-6 w-6 shrink-0" />
            <label htmlFor={`source-${value}`} className="py-2.5">{label}</label>
          </div>
        ))}
      </fieldset>

      <fieldset className="min-w-0 mt-8">
        <legend className="text-xl font-bold">{file ? 'Je slimme meter en je panelen' : 'Je jaarafrekening'}</legend>
        {file ? (
          <Upload upload={upload} error={e.csvFile} onUpload={onUpload} />
        ) : (
          <>
            <p className="mt-1">
              Je vindt deze getallen op je jaarafrekening van je energieleverancier. kWh (kilowattuur) is de eenheid waarin
              stroom wordt gemeten.
            </p>
            {field('importNormal', een ? 'Stroom van het net' : 'Stroom van het net, normaal tarief', 'Hoeveel kWh je per jaar van het net haalt. Bijvoorbeeld 2500.', 'kWh')}
            {!een && field('importDal', 'Stroom van het net, daltarief', 'Dal is het goedkopere tarief in de nacht en het weekend. Bijvoorbeeld 1500.', 'kWh')}
            {field('exportKwh', 'Teruggeleverd', 'Terugleveren: de stroom van je panelen die je niet zelf gebruikt en naar het net gaat. Bijvoorbeeld 3000.', 'kWh')}
          </>
        )}
        {field('kWp', 'Vermogen van je panelen', 'kWp (kilowattpiek) is hoeveel stroom je panelen maximaal maken. Bijvoorbeeld 4,5. Weet je dit niet? Laat het leeg en vul hieronder het aantal panelen in.', 'kWp')}
        {f.kWp.trim() === '' && (
          <>
            {field('panels', 'Aantal panelen', 'Bijvoorbeeld 12.')}
            {field('wpPerPanel', 'Vermogen per paneel', 'Staat op het paneel of op de factuur van de installateur. Bijvoorbeeld 400.', 'Wp')}
          </>
        )}
        <Select
          id="orientation"
          label="Op welke kant liggen je panelen?"
          value={f.orientation}
          options={[['south', 'Zuid'], ['eastWest', 'Oost en west'], ['east', 'Oost'], ['west', 'West']]}
          onChange={(v) => set({ orientation: v as FormState['orientation'] })}
        />
      </fieldset>

      <fieldset className="min-w-0 mt-8">
        <legend className="text-xl font-bold">Je contract</legend>
        <Select
          id="contractKind"
          label="Wat voor contract heb je nu?"
          hint="Bij een vast of variabel contract betaal je een vaste prijs per kWh. Bij een dynamisch contract verandert de prijs elk uur of kwartier."
          value={f.contractKind}
          options={[['vast', 'Vast of variabel'], ['dynamisch', 'Dynamisch']]}
          onChange={(v) => set({ contractKind: v as FormState['contractKind'] })}
        />
        {f.contractKind === 'vast' && (
          <>
            {field('normalPerKwh', een ? 'Stroomprijs' : 'Stroomprijs, normaal tarief', 'In euro per kWh, inclusief belasting. Bijvoorbeeld 0,27.', '€/kWh')}
            {!een && field('dalPerKwh', 'Stroomprijs, daltarief', 'In euro per kWh, inclusief belasting. Bijvoorbeeld 0,25.', '€/kWh')}
            {field('feedInPerKwh', 'Terugleververgoeding', 'Wat je leverancier je betaalt per kWh die je teruglevert. Bijvoorbeeld 0,06.', '€/kWh')}
            {field('fixedPerYear', 'Vaste leveringskosten', 'De vaste kosten van je leverancier per jaar, zonder netbeheerkosten. Bijvoorbeeld 90.', '€ per jaar')}
          </>
        )}
        <Select
          id="dalMode"
          label="Wanneer geldt je daltarief?"
          hint="Dat hangt af van je netbeheerder. Die staat op je jaarafrekening."
          value={f.dalMode}
          options={[...GRID_OPERATORS.map((o) => [o.id, o.name] as [string, string]), ['een', 'Eén tarief (geen daltarief)'], ['eigen', 'Eigen tijden']]}
          onChange={(v) => set({ dalMode: v })}
        />
        {f.dalMode === 'eigen' && (
          <>
            {field('dalStart', 'Daltarief begint om', 'Een tijd per kwartier, bijvoorbeeld 23:00.')}
            {field('dalEnd', 'Daltarief stopt om', 'Een tijd per kwartier, bijvoorbeeld 07:00.')}
            <Check id="dalWeekends" label="Ook het hele weekend daltarief" checked={f.dalWeekends} onChange={(v) => set({ dalWeekends: v })} />
            <Check id="dalHolidays" label="Ook op feestdagen daltarief" checked={f.dalHolidays} onChange={(v) => set({ dalHolidays: v })} />
          </>
        )}
      </fieldset>

      <fieldset className="min-w-0 mt-8">
        <legend className="text-xl font-bold">Wat kun je verschuiven?</legend>
        <p className="mt-1">Apparaten die je ook kunt aanzetten als de zon schijnt.</p>
        {field('washesPerWeek', 'Wasbeurten per week', 'Bijvoorbeeld 3.')}
        {field('dishPerWeek', 'Vaatwasbeurten per week', 'Bijvoorbeeld 5.')}
        <Check id="dishwasherDaytime" label="De vaatwasser kan ook overdag draaien" checked={f.dishwasherDaytime} onChange={(v) => set({ dishwasherDaytime: v })} />
        {field('evKwhPerWeek', 'Elektrische auto: laden per week', 'Hoeveel kWh je auto thuis laadt. Geen elektrische auto? Vul 0 in.', 'kWh')}
        <Check id="evHomeDaytime" label="De auto staat overdag vaak thuis" checked={f.evHomeDaytime} onChange={(v) => set({ evHomeDaytime: v })} />
      </fieldset>

      <button type="submit" disabled={busy} className="mt-8 min-h-11 rounded bg-accent px-5 py-3 font-semibold text-on-accent">
        Bereken
      </button>
    </form>
  );
}
