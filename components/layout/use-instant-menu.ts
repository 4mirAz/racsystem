"use client";

import { useRef, useState, type PointerEvent } from "react";

// base-ui Menu (floating-ui useClick) buka menu pada mousedown, tetapi tunggu requestAnimationFrame
// seterusnya. Bila pelayar perlahankan frame selepas muat halaman (diukur sehingga 1 saat), menu
// lambat terbuka dan klik kedua pengguna menutupnya semula, jadi butang Log Keluar nampak rosak.
// Hook ini buka atau tutup menu terus pada klik penuding. Panggilan rAF base-ui yang datang
// kemudian membawa nilai yang sama, jadi tiada togol berganda. Papan kekunci kekal ikut base-ui.
export function useInstantMenu() {
  const [open, setOpen] = useState(false);
  const pointerRef = useRef<{ wasOpen: boolean } | null>(null);

  return {
    rootProps: { open, onOpenChange: (next: boolean) => setOpen(next) },
    triggerProps: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        pointerRef.current = event.button === 0 ? { wasOpen: open } : null;
      },
      onClick: () => {
        const pointer = pointerRef.current;
        pointerRef.current = null;
        if (pointer) setOpen(!pointer.wasOpen);
      },
    },
  };
}
