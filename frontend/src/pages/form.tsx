import { createSignal, For, Match, Show, Switch, type Accessor, type Setter } from 'solid-js';
import { A, useParams } from '@solidjs/router';

import {
  ageOptions,
  categories,
  genderOptions,
  MAX_TOPICS,
  topics,
  TOTAL_STEPS,
  type CategoryId,
} from '../data/questions';

// UI only for now: answers live in memory. Next round loads them (GET) and saves them (PUT).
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

  const next = () => (isLast() ? setView('done') : setStep((s) => s + 1));
  const skip = () => setView('saved'); // TODO next round: PUT the answers first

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
    </section>
  );
}
