import { useEffect } from 'react';

export function usePointerGlow(artRef, cardRef) {
  useEffect(() => {
    const art = artRef.current;
    const card = cardRef.current;
    if (!art || !card || !window.matchMedia('(hover: hover)').matches) {
      return undefined;
    }

    let frame = 0;
    let lastEvent;

    const onMove = (event) => {
      lastEvent = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const artRect = art.getBoundingClientRect();
        art.style.setProperty(
          '--gx',
          `${((lastEvent.clientX - artRect.left) / artRect.width) * 100}%`
        );
        art.style.setProperty(
          '--gy',
          `${((lastEvent.clientY - artRect.top) / artRect.height) * 100}%`
        );
        const cardRect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${lastEvent.clientX - cardRect.left}px`);
        card.style.setProperty('--my', `${lastEvent.clientY - cardRect.top}px`);
      });
    };

    const onLeave = () => {
      card.style.removeProperty('--mx');
      card.style.removeProperty('--my');
    };

    document.addEventListener('pointermove', onMove);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [artRef, cardRef]);
}
