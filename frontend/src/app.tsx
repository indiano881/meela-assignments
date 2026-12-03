import { Suspense, type ParentComponent } from 'solid-js';

const App: ParentComponent = (props) => (
  <main class="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center p-6">
    <Suspense>{props.children}</Suspense>
  </main>
);

export default App;
