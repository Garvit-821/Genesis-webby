/* Runs before first paint (blocking, in <head>) so the saved reduced-motion choice applies at once. Kept as a file, not inline, for the Content-Security-Policy. */
try { if (localStorage.getItem('gh-motion') === 'reduced') document.documentElement.dataset.motion = 'reduced'; } catch (e) {}
