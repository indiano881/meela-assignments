import { Suspense, type ParentComponent } from 'solid-js';

const App: ParentComponent = (props) => (
  <main class="mx-auto max-w-xl p-6">
    <Suspense>{props.children}</Suspense>
  </main>
);

export default App;
