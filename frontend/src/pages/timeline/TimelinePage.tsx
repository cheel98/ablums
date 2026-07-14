import { useEffect, useMemo, useState } from 'react';
import { photoApi } from '@/api/photo';
import { timelineApi } from '@/api/timeline';
import PhotoViewer from '@/components/PhotoViewer';
import {
  AlbumToolbar,
  Button,
  EmptyState,
  ErrorAlert,
  Input,
  Loading,
  Modal,
  PageShell,
  PhotoPrintCard,
  SectionPanel,
} from '@/components/ui';
import { useChildStore } from '@/stores/child.store';
import type { Milestone, Photo, TimelineMonth } from '@/types';

type MilestoneType = 'birthday' | 'first-step' | 'first-word' | 'custom';

const milestoneTypeOptions = [
  { value: 'birthday', label: '生日' },
  { value: 'first-step', label: '第一次走路' },
  { value: 'first-word', label: '第一次说话' },
  { value: 'custom', label: '自定义' },
];

export default function TimelinePage() {
  const { children } = useChildStore();
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>();
  const [timelineData, setTimelineData] = useState<TimelineMonth[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [allPhotos, setAllPhotos] = useState<Photo[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Map<string, string>>(new Map());
  const [viewerPhotos, setViewerPhotos] = useState<Array<{ id: string; url: string; uploadedAt: string; mimeType?: string | null }>>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState<MilestoneType>('custom');

  const loadTimeline = async () => {
    setLoading(true);
    setError(null);
    try {
      const [timelineResponse, milestoneResponse] = await Promise.all([
        timelineApi.getTimeline({ childId: selectedChildId }),
        timelineApi.getMilestones({ childId: selectedChildId, limit: 100 }),
      ]);

      const months = timelineResponse.months || [];
      const photos = months.flatMap((month) => month.photos || []);
      setTimelineData(months);
      setMilestones(milestoneResponse.data || []);
      setAllPhotos(photos);

      if (photos.length > 0) {
        const ids = photos.map((photo) => photo.id);
        const [thumbs, originals] = await Promise.all([
          photoApi.getPhotoUrlsBatch(ids, 'thumb'),
          photoApi.getPhotoUrlsBatch(ids, 'original'),
        ]);
        setPhotoUrls(thumbs);
        setViewerPhotos(
          photos.map((photo) => ({
            id: photo.id,
            url: originals.get(photo.id) || '',
            uploadedAt: photo.uploadedAt,
            mimeType: photo.mimeType,
          }))
        );
      } else {
        setPhotoUrls(new Map());
        setViewerPhotos([]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || '加载时光轴失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTimeline();
  }, [selectedChildId]);

  const milestonesByMonth = useMemo(() => {
    const map = new Map<string, Milestone[]>();
    milestones.forEach((milestone) => {
      const eventDate = new Date(milestone.eventDate);
      const key = `${eventDate.getFullYear()}-${eventDate.getMonth()}`;
      map.set(key, [...(map.get(key) || []), milestone]);
    });
    return map;
  }, [milestones]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setDate('');
    setType('custom');
  };

  const handleCreateMilestone = async () => {
    if (!title.trim() || !date) {
      setError('请填写里程碑标题和日期');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await timelineApi.createMilestone({
        title: title.trim(),
        description: description || undefined,
        eventDate: date,
        eventType: type,
        childId: selectedChildId,
      });
      resetForm();
      setModalOpen(false);
      await loadTimeline();
    } catch (err: any) {
      setError(err.response?.data?.message || '保存里程碑失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!confirm('确定要删除这条成长故事吗？')) return;
    try {
      await timelineApi.deleteMilestone(milestoneId);
      setMilestones((prev) => prev.filter((item) => item.id !== milestoneId));
    } catch (err: any) {
      setError(err.response?.data?.message || '删除里程碑失败');
    }
  };

  const handlePhotoDelete = async (photoId: string) => {
    if (!confirm('确定要删除这张照片吗？')) return;
    try {
      await photoApi.deletePhoto(photoId);
      setAllPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
      setViewerPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
      setPhotoUrls((prev) => {
        const next = new Map(prev);
        next.delete(photoId);
        return next;
      });
      await loadTimeline();
    } catch (err: any) {
      setError(err.response?.data?.message || '删除照片失败');
    }
  };

  const openViewer = (photo: Photo) => {
    const index = allPhotos.findIndex((item) => item.id === photo.id);
    setViewerIndex(Math.max(index, 0));
    setViewerOpen(true);
  };

  if (loading) return <Loading text="正在铺开时光轴..." />;

  return (
    <PageShell
      title="时光轴"
      subtitle="按月份翻看照片和成长故事，让时间变成一本可以向下翻的手账。"
      actions={<button className="btn-primary" onClick={() => setModalOpen(true)}>添加成长故事</button>}
    >
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      <AlbumToolbar>
        <div>
          <p className="text-lg font-bold text-on-surface">筛选宝宝</p>
          <p className="text-base text-on-surface-variant">查看全部或只看某个宝宝的故事。</p>
        </div>
        {children.length > 0 && (
          <select
            className="input min-w-52"
            value={selectedChildId || ''}
            onChange={(event) => setSelectedChildId(event.target.value || undefined)}
          >
            <option value="">全部宝宝</option>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        )}
      </AlbumToolbar>

      {timelineData.length === 0 && milestones.length === 0 ? (
        <EmptyState
          icon="auto_stories"
          title="时光轴还空着"
          description="上传照片或添加第一条成长故事，这里会按月份生成家庭手账。"
          action={{ label: '添加成长故事', onClick: () => setModalOpen(true) }}
        />
      ) : (
        <div className="space-y-8">
          {timelineData.map((month) => {
            const key = `${month.year}-${month.month}`;
            const monthMilestones = milestonesByMonth.get(key) || [];
            const monthTitle = new Date(month.year, month.month).toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
            });

            return (
              <SectionPanel
                key={key}
                title={monthTitle}
                eyebrow={`${month.photos.length} 张照片 · ${monthMilestones.length} 条故事`}
              >
                {monthMilestones.length > 0 && (
                  <div className="mb-5 grid gap-4 md:grid-cols-2">
                    {monthMilestones.map((milestone) => (
                      <article
                        key={milestone.id}
                        className="rounded-[22px] bg-primary-container/55 p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xl font-bold text-on-surface">{milestone.title}</p>
                            <p className="mt-1 text-base text-on-surface-variant">
                              {new Date(milestone.eventDate).toLocaleDateString('zh-CN')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteMilestone(milestone.id)}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-error hover:bg-error-container"
                            aria-label="删除成长故事"
                          >
                            <span className="material-symbols-outlined">delete</span>
                          </button>
                        </div>
                        {milestone.description && (
                          <p className="mt-4 text-base leading-7 text-on-surface-variant">
                            {milestone.description}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                {month.photos.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {month.photos.map((photo) => (
                      <PhotoPrintCard
                        key={photo.id}
                        photo={photo}
                        url={photoUrls.get(photo.id)}
                        onClick={() => openViewer(photo)}
                        onDelete={() => handlePhotoDelete(photo.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[22px] bg-background/75 p-5 text-base text-on-surface-variant">
                    这个月份还没有照片。
                  </p>
                )}
              </SectionPanel>
            );
          })}
        </div>
      )}

      {viewerOpen && viewerPhotos.length > 0 && (
        <PhotoViewer
          photos={viewerPhotos}
          initialIndex={viewerIndex}
          onClose={() => setViewerOpen(false)}
          onDelete={handlePhotoDelete}
          onDownload={(photoId, url) => {
            const link = document.createElement('a');
            link.href = url;
            const photo = allPhotos.find((item) => item.id === photoId);
            link.download = `media-${photoId}.${photo?.mimeType?.startsWith('video/') ? 'mp4' : 'jpg'}`;
            link.click();
          }}
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="添加成长故事"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              取消
            </Button>
            <Button onClick={handleCreateMilestone} disabled={saving}>
              {saving ? '正在保存...' : '保存故事'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="标题"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：第一次自己走路"
            maxLength={100}
          />
          <Input
            label="日期"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <label className="block">
            <span className="mb-2 block text-base font-bold text-on-surface">类型</span>
            <select
              className="input w-full"
              value={type}
              onChange={(event) => setType(event.target.value as MilestoneType)}
            >
              {milestoneTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-bold text-on-surface">描述</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="写下这个瞬间的细节"
              className="input min-h-28 w-full resize-none"
              maxLength={500}
            />
          </label>
        </div>
      </Modal>
    </PageShell>
  );
}
