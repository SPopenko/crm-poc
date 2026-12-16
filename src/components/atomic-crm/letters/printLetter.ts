/**
 * Prints one letter element through a hidden iframe so the browser's print
 * dialog offers both a printer and "Save as PDF" (works for any script, unlike
 * a hand-built PDF). The page styles are copied so the sheet looks the same.
 */
export const printLetter = (element: HTMLElement, title: string): void => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc || !frame.contentWindow) {
    frame.remove();
    return;
  }
  doc.title = title;
  document
    .querySelectorAll('link[rel="stylesheet"], style')
    .forEach((node) => doc.head.appendChild(node.cloneNode(true)));
  doc.body.style.margin = "24px";
  doc.body.appendChild(element.cloneNode(true));
  const cleanup = () => frame.remove();
  frame.contentWindow.addEventListener("afterprint", cleanup);
  // let the copied stylesheets apply before the dialog opens
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  }, 300);
};
