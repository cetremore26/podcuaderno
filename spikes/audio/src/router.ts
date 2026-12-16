/** A screen of the spike: its hash, the label in the menu and how to draw it. */
export interface Route {
  readonly hash: string;
  readonly label: string;
  readonly render: (main: HTMLElement) => void | Promise<void>;
}

/** A tiny hash router: `#/inicio`, `#/resultados`… The first route is the default. */
export function startRouter(routes: readonly Route[], nav: HTMLElement, main: HTMLElement): void {
  for (const route of routes) {
    const link = document.createElement('a');
    link.href = `#/${route.hash}`;
    link.textContent = route.label;
    nav.append(link);
  }
  const show = () => {
    const hash = location.hash.replace(/^#\//, '');
    const route = routes.find((candidate) => candidate.hash === hash) ?? routes[0];
    for (const link of nav.querySelectorAll('a')) {
      if (link.getAttribute('href') === `#/${route.hash}`)
        link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    main.replaceChildren();
    void route.render(main);
  };
  addEventListener('hashchange', show);
  show();
}
