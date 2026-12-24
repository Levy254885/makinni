import { Component, useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

export const Skeleton = ({ count = 8 }: { count?: number }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4" aria-busy="true" aria-label="Loading">
    {Array.from({ length: count }, (_, i) => <div key={i} className="aspect-[4/5] bg-sand/50 animate-pulse" />)}
  </div>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="text-center py-16 px-4"><h2 className="text-2xl mb-3">{title}</h2><div className="text-muted space-y-4">{children}</div></div>
);
export const ErrorState = ({ message, retry }: { message: string; retry?: () => void }) => (
  <div role="alert" className="text-center py-12"><p className="mb-4">{message}</p>{retry && <button className="btn btn-line" onClick={retry}>Try again</button>}</div>
);
export function Field({ label, error, as, children, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; as?: 'textarea' | 'select'; children?: ReactNode }) {
  const Tag = (as ?? 'input') as 'input';
  return (
    <label className="block">
      <span className="lbl">{label}</span>
      <Tag className="field" aria-invalid={Boolean(error)} rows={as === 'textarea' ? 4 : undefined} {...(props as object)}>{as === 'select' ? children : undefined}</Tag>
      {error && <span className="block text-sm text-red-800 mt-1" role="alert">{error}</span>}
    </label>
  );
}
/** Native dialog gives focus trapping and Escape for free. */
export function Drawer({ open, onClose, title, side = 'right', children }: { open: boolean; onClose: () => void; title: string; side?: 'left' | 'right'; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}
      className={`m-0 h-dvh max-h-dvh w-[min(24rem,90vw)] bg-cream text-ink p-0 backdrop:bg-night/50 ${side === 'right' ? 'ml-auto' : ''}`}>
      <div className="flex items-center justify-between p-4 border-b border-sand">
        <h2 className="text-lg">{title}</h2>
        <button onClick={onClose} aria-label="Close" className="p-2"><X size={20} /></button>
      </div>
      <div className="p-4">{open && children}</div>
    </dialog>
  );
}
export const Breadcrumbs = ({ items }: { items: [string, string?][] }) => (
  <nav aria-label="Breadcrumb" className="text-sm text-muted py-4">
    <ol className="flex flex-wrap gap-2">
      {[['Home', '/'] as [string, string?], ...items].map(([label, to], i, all) => (
        <li key={label + i}>{to && i < all.length - 1 ? <Link to={to} className="hover:underline">{label}</Link> : <span aria-current="page">{label}</span>}{i < all.length - 1 && <span aria-hidden className="ml-2">/</span>}</li>
      ))}
    </ol>
  </nav>
);
export class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <ErrorState message="This page could not be displayed." retry={() => location.reload()} /> : this.props.children; }
}
