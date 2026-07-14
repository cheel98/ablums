import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { albumApi } from '@/api/album';
import { photoApi } from '@/api/photo';
import PhotoViewer from '@/components/PhotoViewer';
import {
  AlbumToolbar,
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Input,
  Loading,
  Modal,
  PageShell,
  PhotoPrintCard,
  SectionPanel,
} from '@/components/ui';
import type { Album, Photo } from '@/types';

export default function AlbumDetailPage() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const [album, setAlbum] = useState<Album | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Map<string, string>>(new Map());
  const [viewerPhotos, setViewerPhotos] = useState<Array<{ id: string; url: string; uploadedAt: string }>>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [albumName, setAlbumName] = useState('');
  const [albumDescription, setAlbumDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [availablePhotos, setAvailablePhotos] = useState<Photo[]>([]);
  const [availablePhotoUrls, setAvailablePhotoUrls] = useState<Map<string, string>>(new Map());
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [loadingAvailablePhotos, setLoadingAvailablePhotos] = useState(false);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [addPhotosError, setAddPhotosError] = useState<string | null>(null);

  const loadAlbum = async () => {
    if (!albumId) return;
    setLoading(true);
    setError(null);
    try {
      const [albumData, photosData] = await Promise.all([
        albumApi.getAlbum(albumId),
        albumApi.getPhotos(albumId, 1, 120),
      ]);
      const photoList = photosData.data || [];
      setAlbum(albumData);
      setPhotos(photoList);
      setAlbumName(albumData.name);
      setAlbumDescription(albumData.description || '');

      if (photoList.length > 0) {
        const ids = photoList.map((photo) => photo.id);
        const [thumbs, originals] = await Promise.all([
          photoApi.getPhotoUrlsBatch(ids, 'thumb'),
          photoApi.getPhotoUrlsBatch(ids, 'original'),
        ]);
        setPhotoUrls(thumbs);
        setViewerPhotos(
          photoList.map((photo) => ({
            id: photo.id,
            url: originals.get(photo.id) || '',
            uploadedAt: photo.uploadedAt,
          }))
        );
      } else {
        setPhotoUrls(new Map());
        setViewerPhotos([]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || '加载相册失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlbum();
  }, [albumId]);

  const handleSaveAlbum = async () => {
    if (!albumId || !albumName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await albumApi.updateAlbum(albumId, {
        name: albumName.trim(),
        description: albumDescription || undefined,
      });
      setEditOpen(false);
      await loadAlbum();
    } catch (err: any) {
      setError(err.response?.data?.message || '保存相册失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAlbum = async () => {
    if (!albumId) return;
    if (!confirm('确定要删除这个相册吗？照片不会被删除。')) return;
    try {
      await albumApi.deleteAlbum(albumId);
      navigate('/albums');
    } catch (err: any) {
      setError(err.response?.data?.message || '删除相册失败');
    }
  };

  const handleRemovePhoto = async (photoId: string) => {
    if (!albumId) return;
    if (!confirm('确定要从相册中移除这张照片吗？')) return;
    try {
      await albumApi.removePhotos(albumId, { photoIds: [photoId] });
      setPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
      setPhotoUrls((prev) => {
        const next = new Map(prev);
        next.delete(photoId);
        return next;
      });
      setViewerPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
      setAlbum((prev) =>
        prev ? { ...prev, photoCount: Math.max(0, (prev.photoCount || 1) - 1) } : prev
      );
    } catch (err: any) {
      setError(err.response?.data?.message || '移除照片失败');
    }
  };

  const openAddPhotosModal = async () => {
    setAddOpen(true);
    setLoadingAvailablePhotos(true);
    setAddPhotosError(null);
    setSelectedPhotoIds(new Set());
    try {
      const response = await photoApi.getPhotos({ page: 1, limit: 120 });
      const albumPhotoIds = new Set(photos.map((photo) => photo.id));
      const candidates = (response.data || []).filter((photo) => !albumPhotoIds.has(photo.id));
      setAvailablePhotos(candidates);
      setAvailablePhotoUrls(
        candidates.length > 0
          ? await photoApi.getPhotoUrlsBatch(candidates.map((photo) => photo.id), 'thumb')
          : new Map()
      );
    } catch (err: any) {
      setAddPhotosError(err.response?.data?.message || '加载可选照片失败');
    } finally {
      setLoadingAvailablePhotos(false);
    }
  };

  const togglePhotoSelection = (photoId: string) => {
    setSelectedPhotoIds((current) => {
      const next = new Set(current);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const handleAddPhotos = async () => {
    if (!albumId || selectedPhotoIds.size === 0) return;
    setAddingPhotos(true);
    setAddPhotosError(null);
    try {
      const result = await albumApi.addPhotos(albumId, {
        photoIds: Array.from(selectedPhotoIds),
      });
      setAddOpen(false);
      await loadAlbum();
      setToast(result.message || `成功添加 ${result.added} 张照片`);
      setTimeout(() => setToast(null), 3000);
    } catch (err: any) {
      setAddPhotosError(err.response?.data?.message || '添加照片失败');
    } finally {
      setAddingPhotos(false);
    }
  };

  if (loading) return <Loading text="正在翻开相册..." />;

  if (!album) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-bold text-on-surface">相册不存在</h2>
          <p className="mt-3 text-on-surface-variant">{error || '没有找到这本相册。'}</p>
          <Button className="mt-6" onClick={() => navigate('/albums')}>
            返回相册书架
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <PageShell
      title={album.name}
      subtitle={album.description || '这本相册由家人手动整理，可以继续添加照片或修改标题描述。'}
      actions={
        <>
          <Button variant="outline" onClick={() => navigate('/albums')}>
            返回书架
          </Button>
          <Button onClick={openAddPhotosModal}>添加照片</Button>
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            编辑
          </Button>
          <Button variant="danger" onClick={handleDeleteAlbum}>
            删除相册
          </Button>
        </>
      }
    >
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}
      {toast && (
        <div className="rounded-[20px] border border-secondary/25 bg-secondary-container/60 p-4 text-base font-bold text-secondary-dim">
          {toast}
        </div>
      )}

      <AlbumToolbar>
        <div>
          <p className="text-lg font-bold text-on-surface">{album.photoCount || photos.length} 张照片</p>
          <p className="text-base text-on-surface-variant">
            创建于 {new Date(album.createdAt).toLocaleDateString('zh-CN')}
          </p>
        </div>
        <button className="btn-primary" onClick={openAddPhotosModal}>
          继续添加
        </button>
      </AlbumToolbar>

      {photos.length === 0 ? (
        <EmptyState
          icon="photo_library"
          title="相册还没有照片"
          description="点击下方按钮，把照片墙里的照片加入这本相册。"
          action={{ label: '添加照片', onClick: openAddPhotosModal }}
        />
      ) : (
        <SectionPanel title="相册照片" eyebrow={`${photos.length} 张`}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo, index) => (
              <PhotoPrintCard
                key={photo.id}
                photo={photo}
                url={photoUrls.get(photo.id)}
                onClick={() => {
                  setViewerIndex(index);
                  setViewerOpen(true);
                }}
                onDelete={() => handleRemovePhoto(photo.id)}
              />
            ))}
          </div>
        </SectionPanel>
      )}

      {viewerOpen && viewerPhotos.length > 0 && (
        <PhotoViewer
          photos={viewerPhotos}
          initialIndex={viewerIndex}
          onClose={() => setViewerOpen(false)}
          onDelete={handleRemovePhoto}
          onDownload={(photoId, url) => {
            const link = document.createElement('a');
            link.href = url;
            link.download = `photo-${photoId}.jpg`;
            link.click();
          }}
        />
      )}

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="编辑相册"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>
              取消
            </Button>
            <Button onClick={handleSaveAlbum} disabled={saving}>
              {saving ? '正在保存...' : '保存'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="相册名称"
            placeholder="输入相册名称"
            value={albumName}
            onChange={(event) => setAlbumName(event.target.value)}
            maxLength={100}
          />
          <label className="block">
            <span className="mb-2 block text-base font-bold text-on-surface">描述</span>
            <textarea
              placeholder="写一句这本相册的故事"
              value={albumDescription}
              onChange={(event) => setAlbumDescription(event.target.value)}
              className="input min-h-28 w-full resize-none"
              maxLength={500}
            />
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={addOpen}
        onClose={() => !addingPhotos && setAddOpen(false)}
        title="添加照片"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)} disabled={addingPhotos}>
              取消
            </Button>
            <Button
              onClick={handleAddPhotos}
              disabled={selectedPhotoIds.size === 0 || addingPhotos}
              loading={addingPhotos}
            >
              {addingPhotos ? '正在添加...' : `添加所选照片（${selectedPhotoIds.size}）`}
            </Button>
          </>
        }
      >
        {addPhotosError && (
          <ErrorAlert message={addPhotosError} onDismiss={() => setAddPhotosError(null)} />
        )}
        {loadingAvailablePhotos ? (
          <div className="py-12">
            <Loading />
          </div>
        ) : availablePhotos.length === 0 ? (
          <div className="py-12 text-center text-on-surface-variant">
            <span className="material-symbols-outlined mb-3 text-[54px] text-primary">
              photo_library
            </span>
            <p className="text-lg font-bold text-on-surface">没有可添加的照片</p>
            <p className="mt-2 text-base">所有照片都已经在这本相册里，或暂时还没有上传照片。</p>
          </div>
        ) : (
          <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {availablePhotos.map((photo) => {
              const selected = selectedPhotoIds.has(photo.id);
              return (
                <button
                  key={photo.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => togglePhotoSelection(photo.id)}
                  className={`group relative aspect-square overflow-hidden rounded-[18px] border-4 transition ${
                    selected ? 'border-primary' : 'border-transparent hover:border-primary/35'
                  }`}
                >
                  {availablePhotoUrls.get(photo.id) ? (
                    <img
                      src={availablePhotoUrls.get(photo.id)}
                      alt={photo.description || '待添加照片'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-primary-container/50 text-primary-dim">
                      <span className="material-symbols-outlined">image</span>
                    </div>
                  )}
                  <span
                    className={`absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-2xl ${
                      selected ? 'bg-primary text-on-primary' : 'bg-on-surface/45 text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      {selected ? 'check' : 'add'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
