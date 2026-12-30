/** Declare server-owned transitions. Guards run against the current transaction snapshot. */
export function defineWorkflow<Context, Action extends string>(
  states: Record<string, Partial<Record<Action, string | ((context: Context) => string)>>>,
  guard: (action: Action, context: Context) => boolean,
) {
  function actions(state: string, context: Context) {
    if (!Object.hasOwn(states, state)) return []
    return (Object.keys(states[state]) as Action[]).filter((action) => guard(action, context))
  }
  function transition(state: string, action: Action, context: Context) {
    if (!actions(state, context).includes(action)) return null
    const next = states[state][action]!
    const destination = typeof next === "string" ? next : next(context)
    if (!Object.hasOwn(states, destination)) throw Error("Unknown workflow destination")
    return destination
  }
  return { actions, transition }
}
