import { useParams } from '@solidjs/router';

// Placeholder: will load saved answers for this id and render the multi-step form.
export default function Form() {
  const params = useParams();
  return (
    <section>
      <h1 class="text-2xl font-bold">Intake form</h1>
      <p class="mt-2 text-sm text-gray-500">Session {params.id}</p>
    </section>
  );
}
