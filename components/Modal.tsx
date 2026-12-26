'use client';

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

/**
 * <dialog> nativo: foco preso, Esc, foco devolvido ao fechar e, onde o navegador suporta, o botão voltar do Android.
 * Fechar passa sempre pelo close() do navegador, que é quem devolve o foco; só depois o pai desmonta.
 */
export default function Modal({ label, className, onClose, onKeyDown, children }: { label: string; className: string; onClose: () => void; onKeyDown?: (e: KeyboardEvent) => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={onClose} onKeyDown={onKeyDown} onClick={(e) => e.target === e.currentTarget && close()}>
      {children(close)}
    </dialog>
  );
}
