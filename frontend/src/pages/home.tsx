import { createSignal, Show } from 'solid-js';
import { useNavigate } from '@solidjs/router';

import { createIntake } from '../api';

export default function Home() {
  // Like React's useNavigate: call it in the component body, not inside a handler.
  const navigate = useNavigate();

  // Like useState, but code is a getter function: read it as code().
  const [code, setCode] = createSignal('');

  // Start = ask the backend to create the intake (POST); the DB row exists from the first click.
  // `starting` disables the button so a double click can't create two intakes.
  const [starting, setStarting] = createSignal(false);
  const [startError, setStartError] = createSignal(false);
  const start = async () => {
    setStarting(true);
    setStartError(false);
    try {
      navigate(`/form/${await createIntake()}`);
    } catch {
      setStartError(true);
      setStarting(false);
    }
  };

  const resume = (e: SubmitEvent) => {
    e.preventDefault();
    navigate(`/form/${code().trim()}`);
  };

  return (
    <section class="rounded-2xl bg-white p-10 shadow-card">
      <p class="font-heading text-3xl font-medium text-rose-700">meela</p>

      <h1 class="mt-8 font-heading text-[32px] leading-tight font-medium">
        Let's get to know you
      </h1>
      <p class="mt-3 text-neutral-600">
        It takes about 5 minutes. You can stop and come back any time.
      </p>

      <button
        type="button"
        onClick={start}
        disabled={starting()}
        class="mt-8 h-12 rounded-full bg-rose-700 px-6 font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
      >
        {starting() ? 'Starting…' : 'Start intake'}
      </button>
      <Show when={startError()}>
        <p class="mt-3 text-sm text-[#A2412C]">
          We couldn't start your form. Please try again in a moment.
        </p>
      </Show>

      <hr class="my-8 border-neutral-200" />

      <form onSubmit={resume}>
        <label for="code" class="font-medium">
          Already started? Paste your code
        </label>
        <div class="mt-2 flex gap-3">
          <input
            id="code"
            value={code()}
            onInput={(e) => setCode(e.currentTarget.value)}
            placeholder="e.g. 3f2b…"
            class="h-12 flex-1 rounded-xl border-[1.5px] border-neutral-500 bg-white px-4 outline-none focus:border-rose-700 focus:ring-3 focus:ring-rose-500/40"
          />
          <button
            type="submit"
            class="h-12 rounded-full bg-rose-100 px-6 font-semibold text-rose-800 hover:bg-rose-200"
          >
            Continue
          </button>
        </div>
      </form>
    </section>
  );
}