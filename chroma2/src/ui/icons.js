// Line icons drawn for this game (24 x 24). `f` marks filled parts.
const P = {
  play: '<path class="f" d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.6 6 3.6 9s-.6 6-3.6 9c-3-3-3.6-6-3.6-9S9 6 12 3z"/>',
  bolt: '<path class="f" d="M13.6 2 5 13.4h5.4L9.2 22 19 9.8h-6z"/>',
  gear: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  key: '<circle cx="8" cy="15.5" r="4.6"/><path d="m11.4 12.1 8.6-8.6M16.4 7.1l3 3"/>',
  bot: '<rect x="4" y="8" width="16" height="11.5" rx="3.5"/><path d="M12 8V4M1.8 12.5v3M22.2 12.5v3"/><circle class="f" cx="9" cy="13.4" r="1.7"/><circle class="f" cx="15" cy="13.4" r="1.7"/><circle class="f" cx="12" cy="3.4" r="1.6"/>',
  cup: '<path d="M7 3.5h10v6a5 5 0 0 1-10 0zM7 5H3.6c0 3.4 1.2 5 3.8 5.2M17 5h3.4c0 3.4-1.2 5-3.8 5.2M12 14.5V18M8 20.5h8"/>',
  star: '<path class="f" d="m12 2.4 2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 17.3l-6.1 3.4L7.3 14l-5-4.6 6.8-.8z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  tongue: '<path d="M3 6c5 0 6 2 8 5s4 5 7 5"/><circle class="f" cx="19" cy="16" r="3.2"/>',
  drop: '<path class="f" d="M12 2.5c3.5 5 6.5 8 6.5 12a6.5 6.5 0 0 1-13 0c0-4 3-7 6.5-12z"/>',
  bomb: '<path class="f" d="M12 7a7 7 0 1 1 0 14 7 7 0 0 1 0-14z"/><path d="M12 7V4.5c0-1.5 3-1.5 4.5-.5"/>',
  fish: '<path d="M3 12c3-5 9-6.5 13-2.5l4.5-3v11l-4.5-3C12 18.5 6 17 3 12z"/><circle class="f" cx="8" cy="11" r="1.5"/>',
  jump: '<path d="M12 20V5M5.5 11 12 4.5 18.5 11"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="4"/>',
  map: '<path d="m3 6.5 6-3 6 3 6-3v14l-6 3-6-3-6 3zM9 3.5v14M15 6.5v14"/>',
  hand: '<path d="M8 13V5.5a1.7 1.7 0 0 1 3.4 0V11m0-1.5V4a1.7 1.7 0 0 1 3.4 0v6m0-3a1.7 1.7 0 0 1 3.4 0v7c0 4-2.5 7-6.5 7-3.5 0-5-2-6.8-5l-2-3.4c-.8-1.5 1-2.7 2.2-1.5L8 14"/>',
  target: '<circle cx="12" cy="12" r="8"/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"/>',
};
export const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
