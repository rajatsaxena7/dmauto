import * as React from "react"

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  const getMql = React.useCallback(
    () => window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`),
    []
  )

  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      const mql = getMql()
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    [getMql]
  )

  const getSnapshot = React.useCallback(() => getMql().matches, [getMql])
  const getServerSnapshot = React.useCallback(() => false, [])

  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
