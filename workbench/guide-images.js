const viewer = document.querySelector("#guide-image-viewer");

if (viewer && typeof viewer.showModal === "function") {
  const title = viewer.querySelector("#guide-image-title");
  const stage = viewer.querySelector(".guide-viewer-stage");
  const notes = viewer.querySelector(".guide-viewer-notes");
  let trigger;

  for (const link of document.querySelectorAll(".guide-shot-link")) {
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      trigger = link;
      title.textContent = link.dataset.title;
      stage.replaceChildren(link.querySelector(".guide-shot-frame").cloneNode(true));
      notes.replaceChildren(link.closest("figure").querySelector("figcaption ol").cloneNode(true));
      viewer.showModal();
      stage.scrollTo(0, 0);
      const viewport = stage.getBoundingClientRect();
      const first = stage.querySelector(".guide-shot-number").getBoundingClientRect();
      stage.scrollTo(
        Math.max(0, first.left - viewport.left - stage.clientWidth / 3),
        Math.max(0, first.top - viewport.top - stage.clientHeight / 3)
      );
    });
  }

  viewer.addEventListener("close", () => {
    if (viewer.open) return;
    stage.replaceChildren();
    notes.replaceChildren();
    trigger?.focus();
  });
}
