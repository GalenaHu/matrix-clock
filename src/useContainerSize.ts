import { useEffect, useRef, useState } from 'react';

export function useContainerSize(width?: number, height?: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element || (width !== undefined && height !== undefined)) return;
    const measure = () => {
      const next = { width: element.clientWidth, height: element.clientHeight };
      setMeasured(previous => previous.width === next.width && previous.height === next.height ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width, height]);

  return { ref, width: width ?? measured.width, height: height ?? measured.height };
}
