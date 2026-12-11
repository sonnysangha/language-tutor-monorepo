type NavState = {
  index: number;
  routes: { name: string; key?: string; params?: object }[];
};

type NavigationLike = {
  getState: () => NavState | undefined;
  dispatch: (action: { type: "RESET"; payload: object }) => void;
};

/**
 * Swaps the current lesson screen (and the overview directly below it) for
 * another lesson's overview, so Back never lands on a stale overview.
 */
export function openLessonOverviewInPlace(
  navigation: NavigationLike,
  router: { replace: (href: string) => void },
  lessonKey: string
) {
  const state = navigation.getState();
  if (!state) {
    router.replace(`/lessons/${encodeURIComponent(lessonKey)}/overview`);
    return;
  }
  const routes = state.routes.slice(0, state.index + 1);
  let end = routes.length;
  if (routes[end - 1]?.name === "lessons/[key]/index") end -= 1;
  if (routes[end - 1]?.name === "lessons/[key]/overview") end -= 1;
  const next = [
    ...routes.slice(0, end),
    { name: "lessons/[key]/overview", params: { key: lessonKey } },
  ];
  navigation.dispatch({
    type: "RESET",
    payload: { ...state, routes: next, index: next.length - 1 },
  });
}
