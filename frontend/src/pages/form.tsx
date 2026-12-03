import {
  createEffect,
  createResource,
  createSignal,
  For,
  Match,
  on,
  onCleanup,
  Show,
  Switch,
  type Accessor,
  type Setter,
} from 'solid-js';
import { A, useParams } from '@solidjs/router';

import { getIntake, saveIntake, type SaveBody } from '../api';
import {
  ageOptions,
  categories,
  genderOptions,
  KEYS,
  MAX_TOPICS,
  topics,
  TOTAL_STEPS,
  type CategoryId,
} from '../data/questions';

const AUTOSAVE_DELAY_MS = 3000;

// The multi-step intake form. The server is the source of truth:
// on open we load the saved intake (GET) and every change is saved back (PUT),
// so reopening /form/<id> later continues exactly where the user left off.
export default function Form() {
  const params = useParams();

  // ---- State (like useState, but read with ()) ----
  const [view, setView] = createSignal<'form' | 'saved' | 'done'>('form');
  const [step, setStep] = createSignal(0); // 0, 1, 2
  const [category, setCategory] = createSignal<CategoryId | 'all'>('all');
  const [selected, setSelected] = createSignal<string[]>([]);
  const [age, setAge] = createSignal('');
  const [gender, setGender] = createSignal('');
  const [copied, setCopied] = createSignal(false);
  const [saveStatus, setSaveStatus] = createSignal<'idle' | 'saving' | 'saved' | 'error'>(
    'idle',
  );

  // Plain variables, not signals: the UI never displays them, so they don't need to be reactive.
  let loaded = false; // true once a real intake was loaded; we never save before that
  let lastSaved = ''; // JSON of the last body the server accepted, to skip no-op saves
  let timer: ReturnType<typeof setTimeout> | undefined; // pending autosave

  // ---- Converting between the form's signals and the API's answers ----
  // The API stores every answer as a string; the multi-choice list goes as JSON text.
  const toAnswers = () => {
    const answers: Record<string, string> = { [KEYS.helpWith]: JSON.stringify(selected()) };
    if (age()) answers[KEYS.age] = age();
    if (gender()) answers[KEYS.gender] = gender();
    return answers;
  };
  const fromAnswers = (answers: Record<string, string>) => {
    setSelected(JSON.parse(answers[KEYS.helpWith] ?? '[]'));
    setAge(answers[KEYS.age] ?? '');
    setGender(answers[KEYS.gender] ?? '');
  };
  const snapshot = (): SaveBody => ({ step: step(), answers: toAnswers() });

  // ---- Load (resume) ----
  // createResource = Solid's async data primitive (like a mini React Query):
  // it calls loadIntake(params.id) and exposes intake(), intake.loading, intake.error.
  // The fetcher also copies the data into the editable signals, which saves us an extra effect.
  const loadIntake = async (id: string) => {
    const data = await getIntake(id); // null = unknown id (404)
    if (data) {
      setStep(Math.min(data.step, TOTAL_STEPS - 1));
      fromAnswers(data.answers);
      if (data.completed) setView('done');
      lastSaved = JSON.stringify(snapshot()); // what the server has now
      loaded = true;
    }
    return data;
  };
  const [intake] = createResource(() => params.id, loadIntake);

  // ---- Save ----
  // Sends the full snapshot (PUT is idempotent: sending it twice is harmless).
  // `extra` adds { completed: true } on Finish.
  const saveNow = async (extra: Partial<SaveBody> = {}) => {
    clearTimeout(timer);
    timer = undefined;
    if (!loaded || !params.id) return;

    const body = { ...snapshot(), ...extra };
    const json = JSON.stringify(body);
    if (json === lastSaved) return; // nothing changed: no request

    setSaveStatus('saving');
    try {
      await saveIntake(params.id, body);
      lastSaved = json;
      setSaveStatus('saved');
    } catch {
      // Gentle failure: never block the user, just try again a bit later.
      setSaveStatus('error');
      timer = setTimeout(() => void saveNow(extra), AUTOSAVE_DELAY_MS);
    }
  };

  // Autosave (debounced): whenever the answers or step change, (re)start a 3 s timer.
  // Ticking 5 boxes quickly = 1 request, sent 3 s after the last tick.
  // on(..., { defer: true }) = run only on changes, not once at startup
  // (like a useEffect that skips its first run).
  createEffect(
    on(
      () => JSON.stringify(snapshot()),
      (json) => {
        clearTimeout(timer);
        if (loaded && json !== lastSaved) timer = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
      },
      { defer: true },
    ),
  );

  // Flush on leave: if the tab is hidden or closed while an autosave is still waiting,
  // send it now. keepalive lets the browser finish the request after the page is gone.
  const flushOnHide = () => {
    if (document.visibilityState !== 'hidden' || !loaded || !params.id) return;
    const body = snapshot();
    const json = JSON.stringify(body);
    if (json === lastSaved) return;
    clearTimeout(timer);
    timer = undefined;
    saveIntake(params.id, body, { keepalive: true })
      .then(() => (lastSaved = json))
      .catch(() => setSaveStatus('error'));
  };
  document.addEventListener('visibilitychange', flushOnHide);

  // Like the cleanup function returned from a React useEffect: runs when the page unmounts.
  onCleanup(() => {
    document.removeEventListener('visibilitychange', flushOnHide);
    clearTimeout(timer);
  });

  // ---- Derived values: plain functions, recomputed when the signals they read change ----
  const visibleTopics = () => {
    const c = category();
    return c === 'all' ? topics : topics.filter((t) => t.categories.includes(c));
  };
  const isFull = () => selected().length >= MAX_TOPICS;
  const isLast = () => step() === TOTAL_STEPS - 1;

  // ---- Actions ----
  // Replace the array instead of mutating it (same rule as React state).
  const toggleTopic = (label: string) =>
    setSelected((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label],
    );

  // Buttons save immediately instead of waiting for the autosave timer.
  // They don't wait for the network: the UI moves on and the indicator shows the result.
  const next = () => {
    if (isLast()) {
      void saveNow({ completed: true });
      setView('done');
    } else {
      setStep((s) => s + 1); // saving step + 1 = reopening lands on the next question
      void saveNow();
    }
  };
  const skip = () => {
    void saveNow(); // saves the current step, so reopening lands on this question
    setView('saved');
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(params.id ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // A radio list for the single-choice steps (age, gender).
  const radioList = (
    name: string,
    options: string[],
    value: Accessor<string>,
    setValue: Setter<string>,
  ) => (
    <div class="mt-6 flex flex-col gap-3">
      <For each={options}>
        {(option) => (
          <label class="flex cursor-pointer items-center gap-3">
            <input
              type="radio"
              name={name}
              checked={value() === option}
              onChange={() => setValue(option)}
              class="size-5 accent-rose-700"
            />
            {option}
          </label>
        )}
      </For>
    </div>
  );

  const heading = 'mt-8 font-heading text-[28px] leading-tight font-medium';
  const primaryButton =
    'h-12 rounded-full bg-rose-700 px-6 font-semibold text-white hover:bg-rose-800';
  const ghostButton =
    'h-12 rounded-full border-[1.5px] border-rose-700 px-6 font-semibold text-rose-700 hover:border-rose-800 hover:bg-rose-800 hover:text-white';

  return (
    <section class="rounded-2xl bg-white p-10 shadow-card">
      <p class="font-heading text-2xl font-medium text-rose-700">meela</p>

      {/* Outer switch: the state of the load. Order matters, the first true `when` wins. */}
      <Switch>
        <Match when={intake.loading}>
          <p class="mt-8 text-neutral-600">Loading your form…</p>
        </Match>

        <Match when={intake.error}>
          <h1 class={heading}>We couldn't reach the server</h1>
          <p class="mt-3 text-neutral-600">
            Your answers are safe. Please check your connection and reload the page.
          </p>
        </Match>

        <Match when={intake() === null}>
          <h1 class={heading}>We couldn't find this form</h1>
          <p class="mt-3 text-neutral-600">
            Check the code you pasted, or start a new form.
          </p>
          <A href="/" class={`${primaryButton} mt-8 inline-flex items-center`}>
            Go to home
          </A>
        </Match>

        <Match when={intake()}>
          <Switch>
            {/* ---- "Skip & do later": how to come back ---- */}
            <Match when={view() === 'saved'}>
              <h1 class={heading}>Your progress is saved</h1>
              <p class="mt-3 text-neutral-600">
                Come back any time and continue where you left off. Paste this code on the
                home page:
              </p>
              <div class="mt-4 flex items-center gap-3 rounded-xl bg-rose-50 p-4">
                <code class="flex-1 text-sm break-all">{params.id}</code>
                <button
                  type="button"
                  onClick={copyCode}
                  class="h-10 rounded-full bg-rose-100 px-4 text-sm font-semibold text-rose-800 hover:bg-rose-200"
                >
                  {copied() ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
              <div class="mt-8 flex items-center justify-between">
                <button type="button" onClick={() => setView('form')} class={ghostButton}>
                  Continue now
                </button>
                <A href="/" class={`${primaryButton} inline-flex items-center`}>
                  Go to home
                </A>
              </div>
            </Match>

            {/* ---- Finished ---- */}
            <Match when={view() === 'done'}>
              <h1 class={heading}>Thank you</h1>
              <p class="mt-3 text-neutral-600">
                We'll use your answers to match you with the right therapist.
              </p>
            </Match>

            {/* ---- The form itself ---- */}
            <Match when={view() === 'form'}>
              {/* Progress */}
              <div class="mt-6 flex items-center gap-3">
                <div class="h-1.5 flex-1 rounded-full bg-rose-200">
                  <div
                    class="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${((step() + 1) / TOTAL_STEPS) * 100}%` }}
                  />
                </div>
                <span class="text-sm text-neutral-600">
                  Step {step() + 1} of {TOTAL_STEPS}
                </span>
              </div>

              {/* Save indicator. Fixed height so the layout doesn't jump when it appears. */}
              <p class="mt-2 h-5 text-right text-sm">
                <Switch>
                  <Match when={saveStatus() === 'saving'}>
                    <span class="text-neutral-600">Saving…</span>
                  </Match>
                  <Match when={saveStatus() === 'saved'}>
                    <span class="text-neutral-600">
                      Saved <span class="text-[#3E6359]">✓</span>
                    </span>
                  </Match>
                  <Match when={saveStatus() === 'error'}>
                    <span class="text-[#A2412C]">Couldn't save, we'll retry</span>
                  </Match>
                </Switch>
              </p>

              <Switch>
                {/* Step 1: topics, filtered by category chips */}
                <Match when={step() === 0}>
                  <h1 class={heading}>What do you need help with?</h1>
                  <p class="mt-2 text-neutral-600">
                    Choose 1–{MAX_TOPICS} areas. Use the filters to narrow the list.
                  </p>

                  {/* Filters + selection summary: stick to the top of the screen while scrolling.
                      -mx-10 px-10 stretches the white background to the card's edges. */}
                  <div class="sticky top-0 z-10 -mx-10 mt-2 bg-white px-10 pt-4 pb-3">
                    <div class="flex flex-wrap gap-2">
                      <For each={[{ id: 'all' as const, label: 'All' }, ...categories]}>
                        {(c) => (
                          <button
                            type="button"
                            onClick={() => setCategory(c.id)}
                            class={`h-9 rounded-full px-4 text-sm font-medium ${
                              category() === c.id
                                ? 'bg-rose-700 text-white'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                            }`}
                          >
                            {c.label}
                          </button>
                        )}
                      </For>
                    </div>

                    <p class="mt-4 text-sm text-neutral-600">
                      <Show when={selected().length > 0} fallback="Nothing selected yet.">
                        Selected ({selected().length}/{MAX_TOPICS}): {selected().join(', ')}
                      </Show>
                    </p>
                    <Show when={isFull()}>
                      <p class="mt-1 text-sm text-rose-800">
                        You can choose up to {MAX_TOPICS}. Untick one to pick another.
                      </p>
                    </Show>
                  </div>

                  {/* No inner scrollbar: the whole page scrolls. */}
                  <div class="mt-2 flex flex-col gap-3">
                    <For each={visibleTopics()}>
                      {(topic) => {
                        const checked = () => selected().includes(topic.label);
                        const locked = () => isFull() && !checked();
                        return (
                          <label
                            class={`flex items-center gap-3 ${locked() ? 'opacity-50' : 'cursor-pointer'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked()}
                              disabled={locked()}
                              onChange={() => toggleTopic(topic.label)}
                              class="size-5 accent-rose-700"
                            />
                            {topic.label}
                          </label>
                        );
                      }}
                    </For>
                  </div>
                </Match>

                {/* Step 2 */}
                <Match when={step() === 1}>
                  <h1 class={heading}>How old are you?</h1>
                  {radioList('age', ageOptions, age, setAge)}
                </Match>

                {/* Step 3 */}
                <Match when={step() === 2}>
                  <h1 class={heading}>Do you prefer a therapist of a specific gender?</h1>
                  {radioList('gender', genderOptions, gender, setGender)}
                </Match>
              </Switch>

              {/* Bottom bar: stays pinned to the bottom of the screen while scrolling. */}
              <div class="sticky bottom-0 z-10 -mx-10 mt-8 flex items-center justify-between border-t border-neutral-200 bg-white px-10 py-4">
                <button type="button" onClick={skip} class={ghostButton}>
                  Skip & do later
                </button>
                <button type="button" onClick={next} class={primaryButton}>
                  {isLast() ? 'Finish' : 'Next →'}
                </button>
              </div>
            </Match>
          </Switch>
        </Match>
      </Switch>
    </section>
  );
}
