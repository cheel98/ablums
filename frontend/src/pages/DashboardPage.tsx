import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { albumApi } from '@/api/album';
import { photoApi } from '@/api/photo';
import { timelineApi } from '@/api/timeline';
import { useChildStore } from '@/stores/child.store';
import { ActionTile, PhotoPrintCard, SectionPanel } from '@/components/ui';
import { Loading } from '@/components/ui/Loading';
import type { Photo } from '@/types';

function babyAge(birthDate?: string | null) {
  if (!birthDate) return '还没有填写生日';
  const birth = new Date(birthDate);
  const now = new Date();
  const diffDays = Math.max(0, Math.floor((now.getTime() - birth.getTime()) / 86400000));
  const years = Math.floor(diffDays / 365);
  const months = Math.floor((diffDays % 365) / 30);
  if (years > 0) return `${years} 岁 ${months} 个月`;
  if (months > 0) return `${months} 个月`;
  return `${diffDays} 天`;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { children, selectedChild, fetchChildren, setSelectedChild } = useChildStore();
  const [photoUrls, setPhotoUrls] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    void fetchChildren();
  }, [fetchChildren]);

  useEffect(() => {
    if (!selectedChild && children.length > 0) {
      setSelectedChild(children[0]);
    }
  }, [children, selectedChild, setSelectedChild]);

  const childId = selectedChild?.id;

  const photosQuery = useQuery({
    queryKey: ['dashboard-photos', childId],
    queryFn: () => photoApi.getPhotos({ childId, page: 1, limit: 8 }),
  });

  const datesQuery = useQuery({
    queryKey: ['dashboard-important-dates', childId],
    queryFn: () => timelineApi.getImportantDates(childId ? { childId } : undefined),
  });

  const albumsQuery = useQuery({
    queryKey: ['dashboard-albums'],
    queryFn: () => albumApi.getAlbums({ page: 1, limit: 4, includePhotoCount: true }),
  });

  const photos = photosQuery.data?.data || [];
  const importantDates = datesQuery.data?.data || [];
  const albums = albumsQuery.data?.data || [];

  useEffect(() => {
    const loadUrls = async () => {
      if (photos.length === 0) {
        setPhotoUrls(new Map());
        return;
      }
      const urls = await photoApi.getPhotoUrlsBatch(
        photos.map((photo) => photo.id),
        'thumb'
      );
      setPhotoUrls(urls);
    };

    void loadUrls();
  }, [photos]);

  const upcomingDates = useMemo(
    () =>
      importantDates
        .slice()
        .sort((a, b) => (a.daysUntilNext ?? 9999) - (b.daysUntilNext ?? 9999))
        .slice(0, 4),
    [importantDates]
  );

  const totalPhotoCount = albums.reduce((sum, album) => sum + (album.photoCount || 0), 0);

  if (photosQuery.isLoading && children.length === 0) {
    return <Loading size="lg" text="正在翻开今天的相册..." />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="overflow-hidden rounded-[32px] bg-primary-container p-6 shadow-album sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-lg font-bold text-primary-dim">今日相册页</p>
              <h1 className="font-headline text-4xl font-bold leading-tight text-on-surface sm:text-6xl">
                {selectedChild ? `${selectedChild.name} 的今天` : '把今天收进家庭相册'}
              </h1>
              <p className="mt-5 text-lg leading-8 text-on-surface-variant">
                用照片、纪念日和小小故事，把一家人的日常整理成可以慢慢翻看的相册。
              </p>
            </div>
            <div className="rounded-[24px] bg-background/70 p-5 shadow-soft">
              <p className="text-base font-bold text-on-surface-variant">当前宝宝</p>
              <p className="mt-2 text-3xl font-bold text-on-surface">
                {selectedChild?.name || '全家'}
              </p>
              <p className="mt-2 text-lg text-secondary-dim">
                {babyAge(selectedChild?.birthDate)}
              </p>
            </div>
          </div>

          {children.length > 1 && (
            <div className="mt-8 flex flex-wrap gap-3">
              {children.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedChild(child)}
                  className={`min-h-[54px] rounded-[18px] px-5 text-base font-bold transition ${
                    selectedChild?.id === child.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-background/70 text-on-surface-variant'
                  }`}
                >
                  {child.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <ActionTile
            title="投放新照片"
            description="拖进来，自动整理进家庭相册"
            icon="add_photo_alternate"
            tone="primary"
            onClick={() => navigate('/upload')}
          />
          <ActionTile
            title="翻照片墙"
            description={`${photos.length} 张最近照片等你查看`}
            icon="photo_library"
            tone="secondary"
            onClick={() => navigate('/photos')}
          />
          <ActionTile
            title="写一条成长故事"
            description="记录第一次、好笑的话和重要瞬间"
            icon="edit_note"
            onClick={() => navigate('/timeline')}
          />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]">
        <SectionPanel
          title="最近放进来的照片"
          eyebrow="胶片带"
          action={
            <button
              type="button"
              className="btn-outline"
              onClick={() => navigate('/photos')}
            >
              查看全部
            </button>
          }
        >
          {photos.length > 0 ? (
            <div className="flex gap-5 overflow-x-auto pb-3">
              {photos.map((photo: Photo, index) => (
                <PhotoPrintCard
                  key={photo.id}
                  photo={photo}
                  url={photoUrls.get(photo.id)}
                  className={`w-60 shrink-0 ${index % 2 === 1 ? 'rotate-[1deg]' : ''}`}
                  onClick={() => navigate('/photos')}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] bg-background/70 p-8 text-center">
              <span className="material-symbols-outlined text-[52px] text-primary">
                add_photo_alternate
              </span>
              <p className="mt-3 text-xl font-bold text-on-surface">今天还没有新照片</p>
              <p className="mt-2 text-base text-on-surface-variant">
                先投放几张照片，这里会变成一条温柔的胶片带。
              </p>
            </div>
          )}
        </SectionPanel>

        <SectionPanel title="快到的纪念日" eyebrow="小提醒">
          <div className="space-y-4">
            {upcomingDates.length > 0 ? (
              upcomingDates.map((date) => (
                <div
                  key={date.id}
                  className="flex items-center gap-4 rounded-[22px] bg-background/75 p-4"
                >
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[20px] bg-secondary text-white">
                    <span className="text-2xl font-bold">{date.daysUntilNext ?? '-'}</span>
                    <span className="text-sm font-bold">天</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-on-surface">{date.title}</p>
                    <p className="mt-1 text-base text-on-surface-variant">
                      {new Date(date.nextDate || date.date).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-[22px] bg-background/75 p-5 text-base text-on-surface-variant">
                暂时没有纪念日提醒，可以去时光轴补上生日、第一次出游或家庭日。
              </p>
            )}
          </div>
        </SectionPanel>
      </section>

      <section className="grid gap-5 sm:grid-cols-3">
        {[
          { label: '相册本', value: albums.length, icon: 'collections_bookmark' },
          { label: '照片线索', value: totalPhotoCount || photos.length, icon: 'photo_camera' },
          { label: '纪念日', value: importantDates.length, icon: 'celebration' },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-4 rounded-[24px] bg-surface-container-lowest/80 p-5 shadow-soft"
          >
            <span className="material-symbols-outlined flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-primary-dim">
              {item.icon}
            </span>
            <div>
              <p className="text-3xl font-bold text-on-surface">{item.value}</p>
              <p className="text-base text-on-surface-variant">{item.label}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
