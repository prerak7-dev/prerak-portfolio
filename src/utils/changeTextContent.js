// Let the text layer capture the outgoing face before React commits new copy.
export function changeTextContent(update, selector = '.archive-scene.active', { key = selector, shouldUpdate = () => true, inPlace = false, crossfade = false } = {}) {
  return new Promise(resolve => {
    const apply = () => { if (shouldUpdate()) update(); };
    const event = new CustomEvent('text-contour-change', { cancelable: true, detail: { update: apply, selector, key, shouldUpdate, inPlace, crossfade, complete: resolve } });
    if (window.dispatchEvent(event)) { apply(); resolve(); }
  });
}
