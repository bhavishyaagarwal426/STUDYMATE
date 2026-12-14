// The offline preview intentionally exercises the production text fallback.
// It never pretends to sanitize or typeset math when those dependencies are absent.
const mathFallback = {
  renderToString(){throw new Error('Math renderer not bundled in the standalone preview.');},
  sanitize(){throw new Error('Sanitizer not bundled in the standalone preview.');}
};
export default mathFallback;
