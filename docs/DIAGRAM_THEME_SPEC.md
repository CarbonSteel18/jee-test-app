# Scientific Diagram Theme Contract (v1)

JEE Test owns the active light/dark theme. PaperForge remains theme-independent: it produces paper content and diagram assets, never reads browser theme state and never regenerates a paper when the theme changes.

## Theme behaviour

- Light mode uses a white drawing surface, black outlines, black labels, and clearly distinguishable colour accents.
- Dark mode uses a matte-black page, white outlines, white labels, and brighter versions of the same semantic accent colours.
- Suggested semantic accents: red for one marked object/vector, blue for another, green for a third, and orange for highlights. A colour must keep the same meaning in both themes.
- Use line style, arrows, labels, and shape markers as well as colour; colour must not be the only way to distinguish scientific meaning.
- Do not apply blanket inversion to raster diagrams or photographs.

## Current asset rendering

The paper engine classifies sanitized image assets by source:

- SVG data URLs and .svg URLs receive paper-asset--vector. In dark mode, a hue-preserving inversion treatment changes black/white diagram contrast while retaining common accent hues.
- Other supported image formats receive paper-asset--static. They keep their original pixels and sit on a white, bordered drawing sheet in both themes.

Classification is applied by the sanitizer after validating the source. Author-supplied CSS classes are not trusted.

## Theme change event

The theme controller sets document.body[data-theme] and dispatches a jee-theme-change event:

    document.addEventListener("jee-theme-change", function (event) {
      const theme = event.detail.theme; // "light" or "dark"
      // Redraw a future canvas-based graph using the selected palette.
    });

CSS-driven diagrams respond directly to the data-theme attribute. Future Canvas renderers may listen for jee-theme-change and redraw. Theme changes must not modify answers, question navigation, submission state, or the examination timer.

## PaperForge compatibility

PaperForge should provide valid, safe SVG source for diagrams intended to adapt to the theme. It may describe semantic roles (outline, label, vector-red, vector-blue, vector-green, highlight-orange) in its generation conventions, but it must not detect or store a user's live theme. A later renderer upgrade may use those roles to produce exact theme palettes instead of relying on the current SVG image filter.