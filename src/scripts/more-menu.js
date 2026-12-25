// «Mer» i toppmenyen (Header.astro): lukkes med Esc, ved klikk utenfor og når fokus går ut av menyen.
document.querySelectorAll('[data-more]').forEach((menu) => {
  const close = (focus) => {
    if (!menu.open) return;
    menu.open = false;
    if (focus) menu.querySelector('summary')?.focus();
  };
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
  menu.addEventListener('focusout', (e) => { if (e.relatedTarget instanceof Node && !menu.contains(e.relatedTarget)) close(false); });
  document.addEventListener('click', (e) => { if (e.target instanceof Node && !menu.contains(e.target)) close(false); });
});
