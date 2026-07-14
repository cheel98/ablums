import type { ReactNode } from 'react';
import type { Photo } from '@/types';
import { cn } from '@/lib/utils';

interface PageShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageShell({
  title,
  subtitle,
  children,
  actions,
  className,
}: PageShellProps) {
  return (
    <div className={cn('mx-auto w-full max-w-7xl space-y-8', className)}>
      <header className="flex flex-col gap-5 rounded-[28px] bg-surface-container-low/80 p-6 shadow-album sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="mb-3 text-base font-bold text-secondary-dim">家庭相册</p>
          <h1 className="font-headline text-4xl font-bold leading-tight text-on-surface sm:text-5xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 max-w-2xl text-lg leading-8 text-on-surface-variant">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

interface SectionPanelProps {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SectionPanel({
  title,
  eyebrow,
  action,
  children,
  className,
}: SectionPanelProps) {
  return (
    <section
      className={cn(
        'rounded-[24px] border border-outline-variant/45 bg-surface-container-lowest/82 p-5 shadow-album sm:p-7',
        className
      )}
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          {eyebrow && (
            <p className="mb-2 text-base font-bold text-secondary-dim">
              {eyebrow}
            </p>
          )}
          <h2 className="font-headline text-2xl font-bold text-on-surface">
            {title}
          </h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

interface ActionTileProps {
  title: string;
  description?: string;
  icon: string;
  onClick?: () => void;
  href?: string;
  tone?: 'primary' | 'secondary' | 'paper' | 'danger';
  className?: string;
}

export function ActionTile({
  title,
  description,
  icon,
  onClick,
  href,
  tone = 'paper',
  className,
}: ActionTileProps) {
  const tones = {
    primary: 'bg-primary text-on-primary shadow-[0_18px_48px_rgba(233,157,117,0.18)]',
    secondary: 'bg-secondary text-white shadow-[0_18px_48px_rgba(143,168,155,0.18)]',
    paper: 'bg-surface-container-lowest text-on-surface hover:bg-primary-container/45',
    danger: 'bg-error-container text-on-error-container',
  };

  const content = (
    <>
      <span className="material-symbols-outlined flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-background/55 text-[30px]">
        {icon}
      </span>
      <span className="min-w-0 text-left">
        <span className="block text-lg font-bold leading-6">{title}</span>
        {description && (
          <span className="mt-1 block text-base leading-6 opacity-78">
            {description}
          </span>
        )}
      </span>
    </>
  );

  const classes = cn(
    'flex min-h-[88px] w-full items-center gap-4 rounded-[22px] p-4 text-left transition duration-200 hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-primary/20',
    tones[tone],
    className
  );

  if (href) {
    return (
      <a className={classes} href={href}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" className={classes} onClick={onClick}>
      {content}
    </button>
  );
}

interface PhotoPrintCardProps {
  photo: Photo;
  url?: string;
  caption?: string;
  onClick?: () => void;
  onDelete?: () => void;
  className?: string;
}

export function PhotoPrintCard({
  photo,
  url,
  caption,
  onClick,
  onDelete,
  className,
}: PhotoPrintCardProps) {
  const title =
    caption ||
    photo.description ||
    photo.child?.name ||
    new Date(photo.uploadedAt).toLocaleDateString('zh-CN');
  const isVideo = photo.mimeType?.startsWith('video/');

  return (
    <article
      className={cn(
        'group rotate-[-0.5deg] rounded-[18px] bg-[#FFF8EA] p-3 shadow-[0_18px_45px_rgba(62,58,57,0.08)] transition duration-200 hover:rotate-0 hover:-translate-y-1',
        className
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className="block w-full overflow-hidden rounded-xl bg-surface-container-high text-left focus:outline-none focus:ring-4 focus:ring-primary/20"
      >
        {url ? (
          isVideo ? (
            <div className="relative aspect-[4/3] w-full bg-black">
              <video
                src={url}
                className="h-full w-full object-cover"
                preload="metadata"
                muted
              />
              <span className="material-symbols-outlined absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-[34px] text-white">
                play_arrow
              </span>
            </div>
          ) : (
            <img
              src={url}
              alt={title}
              className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          )
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-primary-container/55 text-primary-dim">
            <span className="material-symbols-outlined text-[42px]">
              {isVideo ? 'movie' : 'photo'}
            </span>
          </div>
        )}
      </button>
      <div className="flex min-h-[64px] items-center justify-between gap-3 px-2 pt-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-on-surface">{title}</p>
          <p className="mt-1 text-sm text-on-surface-variant">
            {new Date(photo.uploadedAt).toLocaleDateString('zh-CN')}
          </p>
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-error transition hover:bg-error-container"
            aria-label="删除照片"
          >
            <span className="material-symbols-outlined text-[22px]">delete</span>
          </button>
        )}
      </div>
    </article>
  );
}

interface AlbumToolbarProps {
  children: ReactNode;
  className?: string;
}

export function AlbumToolbar({ children, className }: AlbumToolbarProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-[24px] bg-surface-container-low/80 p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      {children}
    </div>
  );
}
