import { useEffect } from "react";

// Sets the browser tab title:  usePageTitle("Events")  gives  "Events | EventPro"
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? title + " | EventPro" : "EventPro";
  }, [title]);
}