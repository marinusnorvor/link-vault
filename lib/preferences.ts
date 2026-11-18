"use client"

// Per-browser preferences kept in localStorage (decision 31). Reads are wrapped in try/catch
// because storage can be unavailable (private windows, blocked site data).
import { useSyncExternalStore } from "react"

export type LibraryLayout = "grid" | "list"

const LAYOUT_KEY = "linkvault:default-library-view"
const EVENT = "linkvault:preferences"

function readLayout(): LibraryLayout {
  try {
    return window.localStorage.getItem(LAYOUT_KEY) === "list" ? "list" : "grid"
  } catch {
    return "grid"
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(EVENT, onChange)
  }
}

export function useDefaultLibraryLayout(): LibraryLayout {
  return useSyncExternalStore(subscribe, readLayout, () => "grid")
}

export function setDefaultLibraryLayout(layout: LibraryLayout) {
  try {
    window.localStorage.setItem(LAYOUT_KEY, layout)
  } catch {
    // Storage unavailable: the choice applies to this visit only.
  }
  window.dispatchEvent(new Event(EVENT))
}
