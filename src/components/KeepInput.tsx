// SPDX-License-Identifier: AGPL-3.0-or-later
// Keep what was typed on this device, or share it as a link. Nothing is stored before a click on the button.
// All texts are concept (B1) — laten controleren.
import { useEffect, useRef, useState } from 'react';
import type { FormState } from '../app/form';
import { forget, load, save, shareLink } from '../app/keep';

const BUTTON = 'mt-3 mr-3 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold';

export function KeepInput({ form }: { form: FormState }) {
  const [saved, setSaved] = useState(false);
  const [done, setDone] = useState<{ form: FormState; text: string; link?: string } | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => setSaved(load() !== null), []);

  const shown = done?.form === form ? done : null; // a message is about what was on screen then

  const copy = async () => {
    const link = shareLink(form, location.href);
    try {
      await navigator.clipboard.writeText(link);
      setDone({ form, text: 'Link gekopieerd.' });
    } catch {
      setDone({ form, text: 'Kopiëren lukt niet. Kopieer de link hieronder zelf.', link });
    }
  };

  return (
    // No aria-labelledby: with it, axe crashes Playwright's Firefox 159 as soon as a field has had focus.
    <section className="mt-10 print:hidden">
      <h2 className="text-xl font-bold">
        Je invoer bewaren of delen
      </h2>
      <p className="mt-2">
        Als je dit tabblad sluit, zijn je getallen weg. Wil je ze bewaren? Dat gebeurt alleen op dit apparaat. Verander
        je daarna iets? Bewaar je invoer dan opnieuw.
        {form.source === 'bestand' && ' Het bestand van je slimme meter bewaren we niet.'}
      </p>
      <div className="-mr-3 flex flex-wrap">
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            const ok = save(form);
            if (ok) setSaved(true);
            setDone({ form, text: ok ? 'Bewaard op dit apparaat.' : 'Bewaren lukt niet in deze browser.' });
          }}
        >
          Bewaar mijn invoer op dit apparaat
        </button>
        {saved && (
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              forget();
              setSaved(false);
              setDone({ form, text: 'Verwijderd.' });
              status.current?.focus(); // this button disappears
            }}
          >
            Verwijder mijn bewaarde invoer
          </button>
        )}
      </div>
      <p className="mt-6">
        Je kunt ook een link maken. Je getallen staan dan in de link zelf, achter het #-teken. Dat deel gaat niet naar
        onze server. Wie de link heeft, kan je getallen zien.
        {form.source === 'bestand' && ' Het bestand van je slimme meter zit er niet bij.'}
      </p>
      <button type="button" className={BUTTON} onClick={copy}>
        Kopieer link met mijn invoer
      </button>
      <p ref={status} role="status" tabIndex={-1} className="mt-3 font-semibold">
        {shown?.text}
      </p>
      {shown?.link && (
        <>
          <label htmlFor="deel-link" className="mt-2 block font-semibold">
            Link met je invoer
          </label>
          <input
            id="deel-link"
            type="text"
            readOnly
            value={shown.link}
            onFocus={(e) => e.target.select()}
            className="mt-1 min-h-11 w-full rounded border-2 border-current bg-page px-3 py-2"
          />
        </>
      )}
    </section>
  );
}
