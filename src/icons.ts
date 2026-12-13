const symbols:Record<string,string> = {
  pause:'<path d="M8 6v12M16 6v12" stroke-width="2.4"/>',
  play:'<path d="M7 4.5 19 12 7 19.5Z"/>',
  camera:'<path d="M3 7h4l1.8-3h6.4L17 7h4a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".48" fill="currentColor"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  shrink:'<path d="M4 9h5V4m6 0v5h5m0 6h-5v5M9 20v-5H4"/>',
  left:'<path d="m14 5-7 7 7 7"/>',
  right:'<path d="m10 5 7 7-7 7"/>',
  grow:'<path d="M12 2 20.66 7v10L12 22l-8.66-5V7zM12 7l4.33 2.5v5L12 17l-4.33-2.5v-5z"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.45 1.45m11.1 11.1L19 19M5 19l1.45-1.45m11.1-11.1L19 5"/>',
  orbit:'<circle cx="12" cy="12" r="3.2"/><path d="M14.5 5.5c2.9-.85 5.3-.44 6.16 1.14 1.55 2.75-1.1 7.44-5.95 10.39s-9.81 3.33-11.4.52C1.83 15 4 10.73 8.15 7.72M5.2 7l3.2.32-.29 3.23"/>',
  pan:'<path d="M3 12h18M12 3v18M6 9l-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3m-6 12 3 3 3-3"/>',
  tune:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="2.6"/><circle cx="15" cy="17" r="2.6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  reset:'<path d="M4 10a8 8 0 1 1 .9 6M4 5v5h5"/>',
  done:'<path d="m4 13 5 5L20 6"/>',
}
export const icon=(name:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24">${symbols[name]}</svg>`
