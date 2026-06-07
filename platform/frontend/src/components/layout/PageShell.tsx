import { type ReactNode } from 'react';

export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <div className="pt-16 md:pt-8 px-4 md:px-8 pb-24 md:pb-8">
      <div className="max-w-lg md:max-w-6xl mx-auto md:flex md:gap-6 md:items-start">
        {children}
      </div>
    </div>
  );
}

export function PageMain({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <main className={`space-y-5 md:flex-1 md:max-w-4xl md:ml-auto ${className}`}>
      {children}
    </main>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-1">
      <div>
        <h1 className="text-xl md:text-2xl font-headline font-bold" style={{ color: 'var(--primary)' }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-1 tabrizi-muted">{subtitle}</p>
        )}
      </div>
      {children}
    </div>
  );
}
