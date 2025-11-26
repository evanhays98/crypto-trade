import { RefObject, useEffect, useState } from 'react';

export function useDisplayObserver(ref: RefObject<HTMLElement | null>) {
  const [boundingRect, setBoundingRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Function to update the bounding rectangle.
    const updateRect = () => {
      setBoundingRect(element.getBoundingClientRect());
    };

    // Set initial bounding rectangle.
    updateRect();

    // MutationObserver to detect style changes (such as display property)
    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
          updateRect();
        }
      });
    });

    mutationObserver.observe(element, {
      attributes: true,
      attributeFilter: ['style'],
    });

    // ResizeObserver to capture size changes.
    const resizeObserver = new ResizeObserver(() => {
      updateRect();
    });
    resizeObserver.observe(element);

    // Scroll event listener to update rect when scrolling occurs.
    const handleScroll = () => {
      updateRect();
    };
    window.addEventListener('scroll', handleScroll, true); // use capture phase to catch scroll events early

    // Cleanup observers and event listener on unmount.
    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [ref]);

  return boundingRect;
}
