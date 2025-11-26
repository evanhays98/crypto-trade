import { useEffect, useState } from 'react';
import { useDisplayObserver } from './useDisplayObserver';

type Placement = {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
};

type ElementLike = React.RefObject<HTMLElement> | string | HTMLElement | null | undefined;

function resolveElement(elementInput: ElementLike): HTMLElement | null {
  if (!elementInput) {
    return null;
  }

  let element: HTMLElement | null = null;

  if (typeof elementInput === 'string') {
    element = document.getElementById(elementInput);
  } else if (elementInput instanceof HTMLElement) {
    element = elementInput;
  } else if ('current' in elementInput) {
    element = elementInput.current;
  }

  return element;
}

export function useAvailablePlacement(
  objectRef: React.RefObject<HTMLElement | null>,
  anchorInput: ElementLike,
  containerInput: ElementLike,
): Placement {
  const [placement, setPlacement] = useState<Placement>({
    top: false,
    right: false,
    bottom: false,
    left: false,
  });


  const obeserverObject = useDisplayObserver(objectRef);


  useEffect(() => {
    function updatePlacement() {
      if (!objectRef.current) return;

      const objectElement = objectRef.current;
      const containerElement = resolveElement(containerInput);
      const anchorElement = resolveElement(anchorInput);

      // If any of the elements are missing, set all placements to false.
      if (!objectElement || !containerElement || !anchorElement) {
        setPlacement({
          top: false,
          right: false,
          bottom: false,
          left: false,
        });
        return;
      }

      // Get bounding rectangles for the elements
      const objectRect = objectElement.getBoundingClientRect();
      const containerRect = containerElement.getBoundingClientRect();
      const anchorRect = anchorElement.getBoundingClientRect();

      // Calculate available space for each placement
      const canPlaceAbove = anchorRect.top - objectRect.height >= containerRect.top;
      const canPlaceBelow = anchorRect.bottom + objectRect.height <= containerRect.bottom;
      const canPlaceLeft = anchorRect.left - objectRect.width >= containerRect.left;
      const canPlaceRight = anchorRect.right + objectRect.width <= containerRect.right;

      setPlacement({
        top: canPlaceAbove,
        right: canPlaceRight,
        bottom: canPlaceBelow,
        left: canPlaceLeft,
      });
    }

    // Initial calculation
    updatePlacement();

  }, [objectRef, containerInput, anchorInput, obeserverObject]);

  return placement;
}
