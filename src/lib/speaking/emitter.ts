/** Minimaler typisierter Event-Emitter. */
export class Emitter<M extends object> {
  private readonly handlers = new Map<keyof M, Set<(value: never) => void>>()

  on<K extends keyof M>(event: K, handler: (value: M[K]) => void): () => void {
    let set = this.handlers.get(event)
    if (!set) {
      set = new Set()
      this.handlers.set(event, set)
    }
    const h = handler as (value: never) => void
    set.add(h)
    return () => {
      set.delete(h)
    }
  }

  protected emit<K extends keyof M>(event: K, value: M[K]): void {
    this.handlers.get(event)?.forEach((h) => {
      try {
        ;(h as (v: M[K]) => void)(value)
      } catch {
        /* ein fehlerhafter Listener darf den Call nicht stören */
      }
    })
  }

  protected clearHandlers(): void {
    this.handlers.clear()
  }
}
